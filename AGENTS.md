# AGENTS.md — Interactive Anywidget Framework Playbook

This document serves as the **operational engineering specification** for AI coding agents working in this repository. It documents the core architecture, runtime environment constraints, authoring contracts, and step-by-step blueprints for upgrading notebooks to use the interactive Anywidget framework.

---

## 1. System Architecture & Critical Runtime Constraints

### 1.1 The JupyterLab RTC / `@datalayer` Comm Disconnect
This workspace uses JupyterLab with `@datalayer/jupyter-server-nbmodel` and `@jupyter/collaboration-extension`. In this setup:
- Cell execution is routed server-side via REST (`POST /api/kernels/<id>/execute`).
- Outputs are committed directly to the collaborative Y-Doc database (`.jupyter_ystore.db`).
- **Critical Consequence**: Client-side WebSocket `comm` channels are **not** opened for cell outputs.
- Standard `ipywidgets` (e.g. `widgets.VBox`, `widgets.IntSlider`) and default Anywidgets emitting only `application/vnd.jupyter.widget-view+json` fail to resolve models on the client, falling back to plain-text string representations (`<... object at 0x...>`).

### 1.2 The `InteractiveAnyWidget` Dual-Mode Solution
All widgets in this repository MUST subclass `InteractiveAnyWidget` (defined in `widgets/__init__.py`), which generates a dual-mode mimebundle:
```python
def _repr_mimebundle_(self, **kwargs):
    return {
        "text/plain": repr(self),
        "text/html": self._repr_html_(),
        "application/vnd.jupyter.widget-view+json": {
            "version_major": 2,
            "version_minor": 1,
            "model_id": self.model_id,
        },
    }, {}
```
Inside `_repr_html_()`:
1. All synced Traitlets (excluding `layout`, `tabbable`, `tooltip`, and private traits) are serialized to a clean JSON state dictionary.
2. The companion JavaScript source string (`str(self._esm)`) is Base64-encoded.
3. A self-mounting `<script type="module">` dynamically loads the module via `await import("data:text/javascript;base64,...")` and invokes `widget.render({ model, el })`.
4. D3.js (v7) is imported directly from `https://esm.sh/d3@7` within the ESM script.

> [!CAUTION]
> **Do NOT attempt to read `self._esm` as a file path inside custom methods.**
> Anywidget automatically coerces `_esm` and `_css` `Path` objects into string contents upon subclass definition. Calling `Path(self._esm).read_text()` will raise `OSError: [Errno 63] File name too long`. Always use `str(self._esm)` and `str(self._css)`.

> [!IMPORTANT]
> **Notebook Trust Required for Saved HTML:**
> When generating or modifying `.ipynb` files containing `text/html` scripts, always sign the notebook via CLI:
> ```bash
> ./venv/bin/jupyter trust <notebook_path>.ipynb
> ```
> Untrusted notebooks sanitize HTML outputs and disable `<script>` tags until trusted.

---

## 2. Standard Widget Authoring Contract

### 2.1 File Structure
All widgets live in the `widgets/` directory as companion assets:
```
widgets/
├── __init__.py               # Python class definitions inheriting from InteractiveAnyWidget
├── <feature>_widget.js       # D3 ESM module exporting { render({ model, el }) }
└── <feature>_widget.css      # Scoped styles using JupyterLab CSS variables with fallbacks
```

### 2.2 Python Class Specification Template
Add new classes to `widgets/__init__.py`:

```python
class MySimulationWidget(InteractiveAnyWidget):
    """
    Brief description of the simulation.
    """
    _esm = WIDGETS_DIR / "my_simulation_widget.js"
    _css = WIDGETS_DIR / "my_simulation_widget.css"

    # Define synced traitlets
    param_a = traitlets.Float(50.0).tag(sync=True)
    param_b = traitlets.Float(100.0).tag(sync=True)
    curve_x = traitlets.List([]).tag(sync=True)
    curve_y = traitlets.List([]).tag(sync=True)
```

### 2.3 Companion JavaScript Specification Template
Create `widgets/my_simulation_widget.js`:

```javascript
import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "my-simulation-container";
    el.appendChild(container);

    // 1. Read initial model state
    let paramA = model.get("param_a") ?? 50.0;
    const curveX = model.get("curve_x") || [];
    const curveY = model.get("curve_y") || [];

    // 2. Build DOM controls (sliders, badges, readouts)
    const controls = document.createElement("div");
    controls.className = "my-sim-controls";
    controls.innerHTML = `
      <div class="slider-group">
        <label for="param-a-slider">Parameter A: <strong id="val-a">${paramA.toFixed(1)}</strong></label>
        <input type="range" id="param-a-slider" min="10" max="200" step="1" value="${paramA}">
      </div>
    `;
    container.appendChild(controls);

    // 3. Setup D3 SVG elements
    const margin = { top: 20, right: 30, bottom: 40, left: 50 };
    const width = 600 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // 4. Scales and axes
    const xScale = d3.scaleLinear().domain(d3.extent(curveX)).range([0, width]);
    const yScale = d3.scaleLinear().domain([0, d3.max(curveY) * 1.1]).range([height, 0]);

    svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(xScale));
    svg.append("g").call(d3.axisLeft(yScale));

    const linePath = svg.append("path")
      .datum(curveX.map((x, i) => ({ x, y: curveY[i] })))
      .attr("fill", "none")
      .attr("stroke", "#2563eb")
      .attr("stroke-width", 2.5)
      .attr("d", d3.line().x(d => xScale(d.x)).y(d => yScale(d.y)));

    // 5. Wire up client-side 60 FPS slider updates
    const slider = controls.querySelector("#param-a-slider");
    const valA = controls.querySelector("#val-a");

    slider.addEventListener("input", (e) => {
      paramA = parseFloat(e.target.value);
      valA.textContent = paramA.toFixed(1);
      
      // Update D3 visuals instantly on the client
      // (Optionally sync to Python model):
      model.set("param_a", paramA);
      model.save_changes();
    });

    // 6. Listen for Python state updates
    model.on("change:curve_y", () => {
      const newY = model.get("curve_y") || [];
      linePath.datum(curveX.map((x, i) => ({ x, y: newY[i] })))
        .attr("d", d3.line().x(d => xScale(d.x)).y(d => yScale(d.y)));
    });
  }
};
```

### 2.4 Companion CSS Specification Template
Create `widgets/my_simulation_widget.css`:

```css
.my-simulation-container {
  font-family: var(--jp-ui-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  color: var(--jp-ui-font-color1, #2b2b2b);
  background: var(--jp-layout-color1, #ffffff);
  border: 1px solid var(--jp-border-color1, #e0e0e0);
  border-radius: 8px;
  padding: 16px;
  margin: 12px 0;
  box-sizing: border-box;
}

.my-sim-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  margin-bottom: 12px;
}
```

---

## 3. Verification & QA Checklist for Agents

When making changes or adding new Anywidgets:

1. **Syntax & Unit Checks**:
   ```bash
   ./venv/bin/python -c "from widgets import <NewWidgetClass>; w = <NewWidgetClass>(); print(w._repr_mimebundle_()[0].keys())"
   ```
   Ensure output keys include `text/plain`, `text/html`, and `application/vnd.jupyter.widget-view+json`.

2. **Headless Execution Verification**:
   Execute the target notebook headlessly:
   ```bash
   ./venv/bin/jupyter nbconvert --to notebook --execute <notebook_path>.ipynb --output <notebook_path>.ipynb
   ```
   Verify exit code is `0`.

3. **Notebook Trust Signing**:
   Always re-sign modified notebooks:
   ```bash
   ./venv/bin/jupyter trust <notebook_path>.ipynb
   ```

4. **Verify No Trailing Garbage**:
   Ensure markdown cells do not have unexpected `execution_count` or `outputs` properties.

