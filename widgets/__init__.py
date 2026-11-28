import anywidget
import traitlets
from pathlib import Path
import sympy as sp
import numpy as np
import base64
import json
import uuid

WIDGETS_DIR = Path(__file__).parent


class InteractiveAnyWidget(anywidget.AnyWidget):
    """
    Base Anywidget supporting both Jupyter comms and rich standalone HTML/JS rendering.
    """
    def _repr_html_(self):
        container_id = f"anywidget-{uuid.uuid4().hex[:8]}"
        esm_text = str(self._esm)
        css_text = str(self._css)
        b64_esm = base64.b64encode(esm_text.encode("utf-8")).decode("utf-8")

        state = {}
        for name, trait in self.traits().items():
            if name in ("layout", "tabbable", "tooltip") or name.startswith("_"):
                continue
            val = getattr(self, name)
            try:
                if hasattr(val, "tolist"):
                    val = val.tolist()
                json.dumps(val)
                state[name] = val
            except Exception:
                pass

        state_json = json.dumps(state)

        return f"""
        <div id="{container_id}" class="anywidget-standalone-host"></div>
        <style>
        {css_text}
        </style>
        <script type="module">
          (async () => {{
            try {{
              const mod = await import("data:text/javascript;base64,{b64_esm}");
              const widget = mod.default;
              const state = {state_json};
              const callbacks = {{}};
              const model = {{
                get(key) {{ return state[key]; }},
                set(key, val) {{
                  state[key] = val;
                  const cbs = callbacks[key] || [];
                  cbs.forEach(cb => cb());
                }},
                save_changes() {{}},
                on(event, cb) {{
                  const key = event.replace("change:", "");
                  if (!callbacks[key]) callbacks[key] = [];
                  callbacks[key].push(cb);
                }}
              }};
              const el = document.getElementById("{container_id}");
              if (el && widget && widget.render) {{
                widget.render({{ model, el }});
              }}
            }} catch (e) {{
              console.error("Anywidget render failed:", e);
              const el = document.getElementById("{container_id}");
              if (el) el.innerHTML = "<div style='color:red;padding:8px;'>Widget render error: " + e.message + "</div>";
            }}
          }})();
        </script>
        """

    def _repr_mimebundle_(self, **kwargs):
        data = {
            "text/plain": repr(self),
            "text/html": self._repr_html_(),
            "application/vnd.jupyter.widget-view+json": {
                "version_major": 2,
                "version_minor": 1,
                "model_id": self.model_id,
            },
        }
        return data, {}


class TangentExplorerWidget(InteractiveAnyWidget):
    """
    Interactive 1st-order derivative Anywidget for exploring tangent slopes and critical points.
    """
    _esm = WIDGETS_DIR / "tangent_widget.js"
    _css = WIDGETS_DIR / "tangent_widget.css"

    x_vals = traitlets.List([]).tag(sync=True)
    y_vals = traitlets.List([]).tag(sync=True)
    f_prime_vals = traitlets.List([]).tag(sync=True)
    crit_pts = traitlets.List([]).tag(sync=True)
    x0 = traitlets.Float(0.0).tag(sync=True)
    formula_f = traitlets.Unicode("").tag(sync=True)
    formula_f_prime = traitlets.Unicode("").tag(sync=True)


class ConcavityExplorerWidget(InteractiveAnyWidget):
    """
    Interactive 2nd-order derivative Anywidget for exploring concavity regions and inflection points.
    """
    _esm = WIDGETS_DIR / "concavity_widget.js"
    _css = WIDGETS_DIR / "concavity_widget.css"

    x_vals = traitlets.List([]).tag(sync=True)
    y_vals = traitlets.List([]).tag(sync=True)
    f_double_prime_vals = traitlets.List([]).tag(sync=True)
    f_prime_vals = traitlets.List([]).tag(sync=True)
    inflection_pts = traitlets.List([]).tag(sync=True)
    crit_pts = traitlets.List([]).tag(sync=True)
    x0 = traitlets.Float(1.0).tag(sync=True)
    formula_f = traitlets.Unicode("").tag(sync=True)
    formula_f2 = traitlets.Unicode("").tag(sync=True)


class MultiOrderAnalyzerWidget(InteractiveAnyWidget):
    """
    Universal Anywidget for synchronized multi-order (0 to 3) derivative exploration with live crosshair.
    """
    _esm = WIDGETS_DIR / "analyzer_widget.js"
    _css = WIDGETS_DIR / "analyzer_widget.css"

    expr_str = traitlets.Unicode("x**4 - 4*x**2 + x").tag(sync=True)
    x_min = traitlets.Float(-2.8).tag(sync=True)
    x_max = traitlets.Float(2.8).tag(sync=True)
    x_vals = traitlets.List([]).tag(sync=True)
    y_f = traitlets.List([]).tag(sync=True)
    y_f1 = traitlets.List([]).tag(sync=True)
    y_f2 = traitlets.List([]).tag(sync=True)
    y_f3 = traitlets.List([]).tag(sync=True)
    crit_pts = traitlets.List([]).tag(sync=True)
    inflection_pts = traitlets.List([]).tag(sync=True)
    error_msg = traitlets.Unicode("").tag(sync=True)

    def __init__(self, expr_str="x**4 - 4*x**2 + x", x_range=(-2.8, 2.8), **kwargs):
        super().__init__(expr_str=expr_str, x_min=x_range[0], x_max=x_range[1], **kwargs)
        self.recompute()

    @traitlets.observe("expr_str")
    def _on_expr_change(self, change):
        self.recompute()

    def recompute(self):
        try:
            x = sp.Symbol('x')
            f_expr = sp.sympify(self.expr_str, locals={'x': x})
            f1_expr = sp.diff(f_expr, x)
            f2_expr = sp.diff(f1_expr, x)
            f3_expr = sp.diff(f2_expr, x)

            f_fn = sp.lambdify(x, f_expr, modules=['numpy'])
            f1_fn = sp.lambdify(x, f1_expr, modules=['numpy'])
            f2_fn = sp.lambdify(x, f2_expr, modules=['numpy'])
            f3_fn = sp.lambdify(x, f3_expr, modules=['numpy'])

            xs = np.linspace(self.x_min, self.x_max, 400)
            y0 = np.array(f_fn(xs), dtype=float)
            if y0.ndim == 0: y0 = np.full_like(xs, float(y0))
            y1 = np.array(f1_fn(xs), dtype=float)
            if y1.ndim == 0: y1 = np.full_like(xs, float(y1))
            y2 = np.array(f2_fn(xs), dtype=float)
            if y2.ndim == 0: y2 = np.full_like(xs, float(y2))
            y3 = np.array(f3_fn(xs), dtype=float)
            if y3.ndim == 0: y3 = np.full_like(xs, float(y3))

            # Critical points (real roots)
            c_pts = []
            try:
                c_sol = sp.solve(f1_expr, x)
                c_pts = [float(c.evalf()) for c in c_sol if c.is_real and self.x_min <= float(c.evalf()) <= self.x_max]
            except Exception:
                pass

            # Inflection points (real roots)
            i_pts = []
            try:
                i_sol = sp.solve(f2_expr, x)
                i_pts = [float(i.evalf()) for i in i_sol if i.is_real and self.x_min <= float(i.evalf()) <= self.x_max]
            except Exception:
                pass

            self.x_vals = xs.tolist()
            self.y_f = y0.tolist()
            self.y_f1 = y1.tolist()
            self.y_f2 = y2.tolist()
            self.y_f3 = y3.tolist()
            self.crit_pts = c_pts
            self.inflection_pts = i_pts
            self.error_msg = ""
        except Exception as e:
            self.error_msg = f"Calculation error: {str(e)}"


class GalaxyRotationWidget(InteractiveAnyWidget):
    """
    Interactive Galaxy Rotation Curve & Dark Matter Halo Anywidget.
    """
    _esm = WIDGETS_DIR / "galaxy_rotation_widget.js"
    _css = WIDGETS_DIR / "galaxy_rotation_widget.css"

    m_stars = traitlets.Float(50.0).tag(sync=True)
    m_dm = traitlets.Float(300.0).tag(sync=True)


class FreezeOutWidget(InteractiveAnyWidget):
    """
    Interactive Thermal Relic Freeze-Out & Popcorn WIMP Miracle Anywidget.
    """
    _esm = WIDGETS_DIR / "freezeout_widget.js"
    _css = WIDGETS_DIR / "freezeout_widget.css"

    log_stickiness = traitlets.Float(-25.7).tag(sync=True)
    mass_gev = traitlets.Float(100.0).tag(sync=True)


class DirectDetectionWidget(InteractiveAnyWidget):
    """
    Interactive Underground Direct Detection Parameter Space & Neutrino Fog Anywidget.
    """
    _esm = WIDGETS_DIR / "direct_detection_widget.js"
    _css = WIDGETS_DIR / "direct_detection_widget.css"

    m_dm = traitlets.Float(80.0).tag(sync=True)
    log_eps = traitlets.Float(-45.0).tag(sync=True)


class CoAnnihilationWidget(InteractiveAnyWidget):
    """
    Interactive SUSY Dark Matter Relic Freeze-Out & Co-Annihilation Solver Anywidget.
    """
    _esm = WIDGETS_DIR / "coannihilation_widget.js"
    _css = WIDGETS_DIR / "coannihilation_widget.css"

    m_chi = traitlets.Float(150.0).tag(sync=True)
    delta_m = traitlets.Float(0.08).tag(sync=True)
    eff_coupling = traitlets.Float(4.0).tag(sync=True)


class PortalExclusionWidget(InteractiveAnyWidget):
    """
    Interactive Vector Mediator Portal Direct Detection & Collider Exclusion Anywidget.
    """
    _esm = WIDGETS_DIR / "portal_exclusion_widget.js"
    _css = WIDGETS_DIR / "portal_exclusion_widget.css"

    log_ma = traitlets.Float(0.0).tag(sync=True)
    log_eps = traitlets.Float(-5.0).tag(sync=True)


class DisplacedVertexWidget(InteractiveAnyWidget):
    """
    Interactive Displaced Vertex Collider Detector Simulator Anywidget.
    """
    _esm = WIDGETS_DIR / "displaced_vertex_widget.js"
    _css = WIDGETS_DIR / "displaced_vertex_widget.css"

    m_a = traitlets.Float(0.8).tag(sync=True)
    log_eps = traitlets.Float(-4.5).tag(sync=True)
    gamma_boost = traitlets.Float(15.0).tag(sync=True)


__all__ = [
    "InteractiveAnyWidget",
    "TangentExplorerWidget",
    "ConcavityExplorerWidget",
    "MultiOrderAnalyzerWidget",
    "GalaxyRotationWidget",
    "FreezeOutWidget",
    "DirectDetectionWidget",
    "CoAnnihilationWidget",
    "PortalExclusionWidget",
    "DisplacedVertexWidget",
]

