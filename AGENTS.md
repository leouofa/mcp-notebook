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

## 3. Migration Blueprints for Future Notebook Upgrades

The following sections define the explicit engineering blueprints for upgrading the 6 existing static simulations across the other two notebooks.

---

### 3.1 Notebook 1: `dark_matter_and_secret_portals_explained.ipynb`

#### Simulation 1: The Galaxy Merry-Go-Round (Rotation Curves)
- **Target Cell**: Cell 3
- **Current Parameters**:
  - `m_stars`: Visible stellar disk mass ($[10, 100]\times 10^{10} M_\odot$, default $50$)
  - `m_dm`: Dark matter halo mass ($[50, 600]\times 10^{10} M_\odot$, default $300$)
- **Physics Equations**:
  - Disk velocity: $v_{stars}(r) = \sqrt{\frac{G \cdot M_{stars} \cdot r^2}{(r^2 + b^2)^{1.5}}}$
  - Halo velocity: $v_{halo}(r) = \sqrt{\frac{G \cdot M_{dm} \cdot r^2}{r^2 + r_c^2}}$
  - Total observed: $v_{total}(r) = \sqrt{v_{stars}^2 + v_{halo}^2}$
  - Keplerian expectation: $v_{kep}(r) \propto 1/\sqrt{r}$
- **Widget Design (`GalaxyRotationWidget`)**:
  - Twin sliders for $M_{stars}$ and $M_{dm}$.
  - D3 SVG curve showing components: Keplerian falloff (dotted gray), visible stars (orange), dark matter halo (dashed cyan), and total flat curve (solid purple/blue).
  - Keplerian Discrepancy indicator highlighting the flat outer velocity plateau.

#### Simulation 2: Popcorn Freeze-Out & Relic Abundance
- **Target Cell**: Cell 5
- **Current Parameters**:
  - `log_stickiness`: $\log_{10}\langle\sigma v\rangle$ ($[-27, -24]$, default $-25.7$)
  - `mass_gev`: Dark matter particle mass ($[10, 500]$ GeV, default $100$)
- **Physics Equations**:
  - Relic density: $\Omega_\chi h^2 \approx \frac{3 \times 10^{-27}\text{ cm}^3\text{/s}}{\langle\sigma v\rangle}$
  - Target Planck observed benchmark: $\Omega_{cdm} h^2 \approx 0.120 \pm 0.001$
- **Widget Design (`FreezeOutWidget`)**:
  - Sliders for $\log_{10}\langle\sigma v\rangle$ and $m_\chi$.
  - D3 logarithmic plot showing the equilibrium trajectory dropping off and freezing out at $x = m/T \approx 20$.
  - Target Planck band ($\Omega h^2 \approx 0.12$) with live match feedback: "WIMP Miracle Achieved!", "Overclosing the Universe", or "Universe Underpopulated".

#### Simulation 3: Underground Billiard Table (Direct Detection)
- **Target Cell**: Cell 7
- **Current Parameters**:
  - `m_dm`: WIMP mass in GeV ($[5, 500]$, default $80$)
  - `log_eps`: Kinetic mixing / cross section scale ($\log_{10}\sigma_{SI}$) ($[-48, -42]$, default $-45$)
- **Widget Design (`DirectDetectionWidget`)**:
  - 2D exclusion parameter space $(\log_{10} m_\chi \text{ vs } \log_{10}\sigma_{SI})$.
  - Exclusion curves for LZ, XENONnT, and SuperCDMS.
  - The Neutrino Fog / Floor limit boundary.
  - Draggable target point $(m_\chi, \sigma_{SI})$ displaying immediate status: "Excluded by LZ", "Viable Discovery Zone", or "Submerged in Neutrino Fog".

---

### 3.2 Notebook 2: `susy_dark_matter_portals_report3.ipynb`

#### Simulation 1: Thermal Relic Freeze-Out & Co-Annihilation Solver
- **Target Cell**: Cell 3
- **Parameters**:
  - `m_chi`: LSP neutralino mass ($[50, 1000]$ GeV)
  - `delta_m`: Mass splitting with NLSP stau/stop ($\Delta m / m_\chi \in [0.01, 0.30]$)
  - `eff_coupling`: Annihilation strength enhancement factor ($[0.1, 10.0]$)
- **Widget Design (`CoAnnihilationWidget`)**:
  - Boltzmann evolution curve: $Y(x)$ vs $x = m/T$.
  - Visualizing the co-annihilation exponential suppression factor $(1 + \Delta)^{1.5} e^{-\Delta x}$.
  - Real-time numerical display of the computed relic abundance $\Omega h^2$.

#### Simulation 2: Direct Detection Parameter Space & Neutrino Floor
- **Target Cell**: Cell 5
- **Parameters**:
  - Dark photon / Vector mediator mass $m_{A'}$ ($[0.01, 10]$ GeV)
  - Kinetic mixing parameter $\epsilon$ ($[10^{-10}, 10^{-2}]$)
- **Widget Design (`PortalExclusionWidget`)**:
  - Synchronized dual-panel: Mediator cross section $\sigma_{SI}(m_\chi)$ on left, $(m_{A'}, \epsilon)$ portal parameter space on right.
  - Interactive crosshairs connecting mediator coupling directly to the direct detection reach.

#### Simulation 3: Displaced Vertex Decay Simulator & Hyperon Calibration
- **Target Cell**: Cell 7
- **Parameters**:
  - Dark photon mass $m_{A'}$ ($[0.2, 5.0]$ GeV)
  - Kinetic mixing $\log_{10}\epsilon$ ($[-7, -3]$)
- **Physics Equations**:
  - Proper lifetime: $c\tau \approx \frac{3}{4 \alpha \epsilon^2 m_{A'}}$
  - Decay length in detector: $d = c\tau \beta \gamma$
- **Widget Design (`DisplacedVertexWidget`)**:
  - Radial concentric rings representing LHC / detector sub-detectors: Beam pipe ($r < 3$ cm), Pixel tracker ($3\text{--}30$ cm), Outer tracker ($30\text{--}110$ cm), and Calorimeter ($>110$ cm).
  - Simulated displaced vertex tracks illustrating where long-lived particles decay inside the detector geometry.

---

## 4. Verification & QA Checklist for Agents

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
