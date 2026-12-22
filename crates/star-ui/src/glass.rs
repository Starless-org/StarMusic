//! The glass: what a floating surface shows of what is behind it, blurred.
//!
//! CSS gives the webview `backdrop-filter` for free; nothing in egui does. The
//! plan (docs/plans/native-ui.md) settled on this shape: copy the pixels under
//! the surface once per frame, blur them on the GPU at a fraction of the size,
//! and draw the result inside the rounded shape with a tint on top.
//!
//! The blur is a dual Kawase: two downsamples and two upsamples, each a handful of
//! texture reads at half the size of the previous. It reaches the radius of a
//! 24 px Gaussian in a fraction of the reads, and the cost scales with the area
//! of the surface, not with what is behind it.
//!
//! It only runs on frames that are drawn at all. An idle window never calls it,
//! so there is no per-frame cost to keep the glass "alive": this is the whole
//! difference with the webview, where one looping dot kept the compositor
//! redrawing the blur 180 times a second.

use std::sync::{Arc, Mutex};

use eframe::egui::{self, Color32, Rect};
use eframe::egui_glow;
use eframe::glow::{self, HasContext};

const VS: &str = "#version 140
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}";

const FS: &str = "#version 140
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform vec2 u_origin;
uniform vec2 u_out;
uniform float u_off;
uniform int u_mode;
uniform float u_radius;
uniform vec4 u_tint;
out vec4 o;

vec3 down(vec2 uv) {
    vec2 h = u_texel * u_off;
    vec3 s = texture(u_tex, uv).rgb * 4.0;
    s += texture(u_tex, uv + vec2(-1.0, -1.0) * h).rgb;
    s += texture(u_tex, uv + vec2( 1.0, -1.0) * h).rgb;
    s += texture(u_tex, uv + vec2(-1.0,  1.0) * h).rgb;
    s += texture(u_tex, uv + vec2( 1.0,  1.0) * h).rgb;
    return s / 8.0;
}

vec3 up(vec2 uv) {
    vec2 h = u_texel * u_off;
    vec3 s = texture(u_tex, uv + vec2(-2.0, 0.0) * h).rgb;
    s += texture(u_tex, uv + vec2(-1.0,  1.0) * h).rgb * 2.0;
    s += texture(u_tex, uv + vec2( 0.0,  2.0) * h).rgb;
    s += texture(u_tex, uv + vec2( 1.0,  1.0) * h).rgb * 2.0;
    s += texture(u_tex, uv + vec2( 2.0,  0.0) * h).rgb;
    s += texture(u_tex, uv + vec2( 1.0, -1.0) * h).rgb * 2.0;
    s += texture(u_tex, uv + vec2( 0.0, -2.0) * h).rgb;
    s += texture(u_tex, uv + vec2(-1.0, -1.0) * h).rgb * 2.0;
    return s / 12.0;
}

void main() {
    vec2 pix = gl_FragCoord.xy - u_origin;
    vec2 uv = pix / u_out;
    vec3 c = (u_mode == 0) ? down(uv) : up(uv);
    float a = 1.0;
    if (u_mode == 2) {
        vec2 q = abs(pix - u_out * 0.5) - (u_out * 0.5 - vec2(u_radius));
        float d = length(max(q, 0.0)) - u_radius;
        a = clamp(0.5 - d, 0.0, 1.0);
        c = mix(c, u_tint.rgb, u_tint.a);
    }
    o = vec4(c, a);
}";

struct Level {
    tex: glow::Texture,
    fbo: Option<glow::Framebuffer>,
    w: i32,
    h: i32,
}

struct State {
    prog: glow::Program,
    vao: glow::VertexArray,
    src: Option<Level>,
    l1: Option<Level>,
    l2: Option<Level>,
}

#[derive(Clone, Default)]
pub struct Glass(Arc<Mutex<Option<State>>>);

impl Glass {
    /// Paints the blurred backdrop of `rect`, inside a rounded corner, under a tint.
    /// Anything drawn after this call, in the same layer or above, sits on the glass.
    pub fn paint(&self, ui: &egui::Ui, rect: Rect, radius: f32, tint: Color32) {
        let state = self.0.clone();
        let ppp = ui.pixels_per_point();
        let callback = egui_glow::CallbackFn::new(move |info, painter| {
            let mut guard = state.lock().unwrap();
            let gl = painter.gl();
            let s = guard.get_or_insert_with(|| unsafe { State::new(gl) });
            unsafe { s.draw(gl, painter.intermediate_fbo(), &info, radius * ppp, tint) };
        });
        ui.painter().add(egui::PaintCallback {
            rect,
            callback: Arc::new(callback),
        });
    }
}

impl State {
    unsafe fn new(gl: &glow::Context) -> Self {
        unsafe {
            let prog = gl.create_program().expect("glass program");
            for (kind, src) in [(glow::VERTEX_SHADER, VS), (glow::FRAGMENT_SHADER, FS)] {
                let sh = gl.create_shader(kind).expect("glass shader");
                gl.shader_source(sh, src);
                gl.compile_shader(sh);
                assert!(
                    gl.get_shader_compile_status(sh),
                    "glass shader: {}",
                    gl.get_shader_info_log(sh)
                );
                gl.attach_shader(prog, sh);
            }
            gl.link_program(prog);
            assert!(
                gl.get_program_link_status(prog),
                "glass link: {}",
                gl.get_program_info_log(prog)
            );
            Self {
                prog,
                vao: gl.create_vertex_array().expect("glass vao"),
                src: None,
                l1: None,
                l2: None,
            }
        }
    }

    unsafe fn level(gl: &glow::Context, slot: &mut Option<Level>, w: i32, h: i32, fbo: bool) {
        unsafe {
            if slot.as_ref().is_some_and(|l| l.w == w && l.h == h) {
                return;
            }
            if let Some(old) = slot.take() {
                gl.delete_texture(old.tex);
                if let Some(f) = old.fbo {
                    gl.delete_framebuffer(f);
                }
            }
            let tex = gl.create_texture().expect("glass texture");
            gl.bind_texture(glow::TEXTURE_2D, Some(tex));
            gl.tex_image_2d(
                glow::TEXTURE_2D,
                0,
                glow::RGBA8 as i32,
                w,
                h,
                0,
                glow::RGBA,
                glow::UNSIGNED_BYTE,
                glow::PixelUnpackData::Slice(None),
            );
            for (p, v) in [
                (glow::TEXTURE_MIN_FILTER, glow::LINEAR),
                (glow::TEXTURE_MAG_FILTER, glow::LINEAR),
                (glow::TEXTURE_WRAP_S, glow::CLAMP_TO_EDGE),
                (glow::TEXTURE_WRAP_T, glow::CLAMP_TO_EDGE),
            ] {
                gl.tex_parameter_i32(glow::TEXTURE_2D, p, v as i32);
            }
            let fbo = fbo.then(|| {
                let f = gl.create_framebuffer().expect("glass fbo");
                gl.bind_framebuffer(glow::FRAMEBUFFER, Some(f));
                gl.framebuffer_texture_2d(
                    glow::FRAMEBUFFER,
                    glow::COLOR_ATTACHMENT0,
                    glow::TEXTURE_2D,
                    Some(tex),
                    0,
                );
                f
            });
            *slot = Some(Level { tex, fbo, w, h });
        }
    }

    unsafe fn pass(
        &self,
        gl: &glow::Context,
        input: &Level,
        out_fbo: Option<glow::Framebuffer>,
        origin: (i32, i32),
        out: (i32, i32),
        mode: i32,
        off: f32,
        radius: f32,
        tint: Color32,
    ) {
        unsafe {
            gl.bind_framebuffer(glow::FRAMEBUFFER, out_fbo);
            gl.viewport(origin.0, origin.1, out.0, out.1);
            gl.active_texture(glow::TEXTURE0);
            gl.bind_texture(glow::TEXTURE_2D, Some(input.tex));
            let loc = |n: &str| gl.get_uniform_location(self.prog, n);
            gl.uniform_1_i32(loc("u_tex").as_ref(), 0);
            gl.uniform_2_f32(
                loc("u_texel").as_ref(),
                1.0 / input.w as f32,
                1.0 / input.h as f32,
            );
            gl.uniform_2_f32(loc("u_origin").as_ref(), origin.0 as f32, origin.1 as f32);
            gl.uniform_2_f32(loc("u_out").as_ref(), out.0 as f32, out.1 as f32);
            gl.uniform_1_f32(loc("u_off").as_ref(), off);
            gl.uniform_1_i32(loc("u_mode").as_ref(), mode);
            gl.uniform_1_f32(loc("u_radius").as_ref(), radius);
            // The shader mixes straight colour by alpha, so it wants the unmultiplied form.
            let [r, g, b, a] = tint.to_srgba_unmultiplied();
            gl.uniform_4_f32(
                loc("u_tint").as_ref(),
                f32::from(r) / 255.0,
                f32::from(g) / 255.0,
                f32::from(b) / 255.0,
                f32::from(a) / 255.0,
            );
            gl.draw_arrays(glow::TRIANGLES, 0, 3);
        }
    }

    unsafe fn draw(
        &mut self,
        gl: &glow::Context,
        target: Option<glow::Framebuffer>,
        info: &egui::PaintCallbackInfo,
        radius_px: f32,
        tint: Color32,
    ) {
        let vp = info.viewport_in_pixels();
        let (w, h) = (vp.width_px.max(2), vp.height_px.max(2));
        let (w1, h1, w2, h2) = (
            (w / 2).max(1),
            (h / 2).max(1),
            (w / 4).max(1),
            (h / 4).max(1),
        );
        unsafe {
            Self::level(gl, &mut self.src, w, h, false);
            Self::level(gl, &mut self.l1, w1, h1, true);
            Self::level(gl, &mut self.l2, w2, h2, true);
            let (src, l1, l2) = (
                self.src.as_ref().unwrap(),
                self.l1.as_ref().unwrap(),
                self.l2.as_ref().unwrap(),
            );

            // What is already on the screen under the surface.
            gl.bind_framebuffer(glow::FRAMEBUFFER, target);
            gl.bind_texture(glow::TEXTURE_2D, Some(src.tex));
            gl.copy_tex_sub_image_2d(
                glow::TEXTURE_2D,
                0,
                0,
                0,
                vp.left_px,
                vp.from_bottom_px,
                w,
                h,
            );

            gl.disable(glow::SCISSOR_TEST);
            gl.disable(glow::BLEND);
            gl.disable(glow::CULL_FACE);
            gl.disable(glow::DEPTH_TEST);
            gl.use_program(Some(self.prog));
            gl.bind_vertex_array(Some(self.vao));

            self.pass(
                gl,
                src,
                l1.fbo,
                (0, 0),
                (w1, h1),
                0,
                1.0,
                0.0,
                Color32::TRANSPARENT,
            );
            self.pass(
                gl,
                l1,
                l2.fbo,
                (0, 0),
                (w2, h2),
                0,
                1.0,
                0.0,
                Color32::TRANSPARENT,
            );
            self.pass(
                gl,
                l2,
                l1.fbo,
                (0, 0),
                (w1, h1),
                1,
                1.0,
                0.0,
                Color32::TRANSPARENT,
            );

            gl.enable(glow::BLEND);
            gl.blend_func(glow::SRC_ALPHA, glow::ONE_MINUS_SRC_ALPHA);
            self.pass(
                gl,
                l1,
                target,
                (vp.left_px, vp.from_bottom_px),
                (w, h),
                2,
                1.0,
                radius_px,
                tint,
            );
            gl.bind_vertex_array(None);
        }
    }
}
