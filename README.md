# Interactive Scientific Computing & Notebook Laboratory

This repository hosts interactive computational notebooks exploring foundational mathematics and advanced theoretical physics. The notebooks combine symbolic computer algebra (**SymPy**), high-performance numerical computing (**NumPy**), publication-quality static graphics (**Matplotlib**), and responsive 60 FPS interactive widgets (**Anywidget** + **D3.js**).

---

## 🚀 Quickstart & Environment Setup

### 1. Prerequisites
- macOS or Linux with **Python 3.10+** (tested on Python 3.15)
- Modern web browser (Chrome, Safari, Firefox, or Edge)

### 2. Virtual Environment Setup
```bash
# Create and activate a clean virtual environment
python3 -m venv venv
source venv/bin/activate

# Install core JupyterLab, collaboration, and notebook tools
pip install jupyterlab jupyter-mcp-server jupyter-collaboration jupyter-mcp-tools ipykernel

# Install scientific dependencies and Anywidget
pip install numpy matplotlib sympy anywidget
```

### 3. Launch JupyterLab
```bash
jupyter lab --port 8888 --IdentityProvider.token MY_TOKEN
```
Access the environment at: [http://localhost:8888/lab?token=MY_TOKEN](http://localhost:8888/lab?token=MY_TOKEN)

> [!TIP]
> If prompted about notebook trust, select **File → Trust Notebook** (or run `./venv/bin/jupyter trust <notebook>.ipynb` via CLI) so rich interactive SVG widgets render automatically on first open.

---

## 🎛️ Interactive Widget Framework Architecture

To provide instantaneous 60 FPS slider scrubbing, dynamic geometric overlays, and crosshair inspections while maintaining portability across all Jupyter environments, the workspace utilizes a **Hybrid SymPy-Traitlets & D3.js Architecture**.

```mermaid
flowchart TD
    subgraph Python Kernel Backend
        A[Symbolic Engine: SymPy] -->|Exact Roots & Derivatives| B[State Store: Traitlets]
        B -->|Sampled Curves & Metadata| C[InteractiveAnyWidget Subclass]
    end

    subgraph Dual-Mode Mimebundle Output
        C --> M1[application/vnd.jupyter.widget-view+json]
        C --> M2[text/html with Dynamic Base64 ESM Import]
        C --> M3[text/plain Text Repr Fallback]
    end

    subgraph Browser Frontend
        M2 -->|JupyterLab RTC / Standalone| D[D3.js v7 via ESM CDN]
        D --> E1[Interactive Sliders & Scrubbers]
        D --> E2[Dynamic Tangents, Fills & Osculating Circles]
        D --> E3[Synchronized Crosshairs Across Multiple Plots]
    end
```

### Why Dual-Mode Mimebundles?
In collaborative JupyterLab environments with `@datalayer/jupyter-server-nbmodel` (where notebook cell execution occurs server-side via REST endpoints rather than client WebSockets), standard `ipywidgets` WebSocket comms are not dispatched to the frontend client, causing conventional widgets to fall back to plain text.

Our `InteractiveAnyWidget` base class in [`widgets/__init__.py`](file:///Users/leonid/src/mcp-notebook/widgets/__init__.py) solves this by emitting:
1. `application/vnd.jupyter.widget-view+json` for environments supporting standard Anywidget comms.
2. `text/html` bundling a dynamic Base64 ESM module import (`await import("data:text/javascript;base64,...")`) that loads the identical companion D3 script and mounts the widget seamlessly without requiring WebSocket comms.
3. `text/plain` as a terminal fallback.

---

## 📚 Notebook Catalog

| Notebook | Topic | Interactivity Status | Key Features |
| :--- | :--- | :--- | :--- |
| [`calculus_derivatives_orders_1_to_3.ipynb`](file:///Users/leonid/src/mcp-notebook/calculus_derivatives_orders_1_to_3.ipynb) | Calculus & Kinematics (Orders 1–3) | **Fully Upgraded (Anywidget + D3)** | • Tangent & Velocity Scrubber<br>• Concavity & Inflection Explorer<br>• Synchronized 4-Order Crosshair Analyzer |
| [`dark_matter_and_secret_portals_explained.ipynb`](file:///Users/leonid/src/mcp-notebook/dark_matter_and_secret_portals_explained.ipynb) | Dark Matter & Secret Portals | **Fully Upgraded (Anywidget + D3)** | • Galaxy Rotation Curves & Halo Masses<br>• Popcorn Relic Freeze-Out & WIMP Miracle<br>• Underground Direct Detection Billiard Simulator |
| [`susy_dark_matter_portals_report3.ipynb`](file:///Users/leonid/src/mcp-notebook/susy_dark_matter_portals_report3.ipynb) | Supersymmetric Dark Sectors | **Fully Upgraded (Anywidget + D3)** | • Co-Annihilation Thermal Relic Solver<br>• Vector Portal Direct Detection & Collider Limits<br>• Displaced Vertex Radial Detector Simulator |

---

## 🧩 The `widgets/` Package Layout

All interactive widget definitions are organized as a clean Python package with companion JavaScript and CSS assets:

```
widgets/
├── __init__.py                  # InteractiveAnyWidget base class & 9 exported widget definitions
├── tangent_widget.js            # D3 renderer for 1st-order tangent line & slope tracking
├── tangent_widget.css           # Styles for tangent slider, stat badges, and SVG charts
├── concavity_widget.js          # D3 renderer for concavity shading & inflection tangents
├── concavity_widget.css         # Styles for concavity indicators and zero-crossing plot
├── analyzer_widget.js           # D3 renderer for 4-panel synchronized multi-order analyzer
├── analyzer_widget.css          # Styles for formula input, preset pills, and stack layout
├── galaxy_rotation_widget.js    # D3 renderer for galaxy rotation curves & halo mass sliders
├── galaxy_rotation_widget.css   # Styles for galaxy rotation indicators and SVG plot
├── freezeout_widget.js          # D3 renderer for relic abundance freeze-out & Planck bounds
├── freezeout_widget.css         # Styles for freeze-out logarithmic chart & status badges
├── direct_detection_widget.js   # D3 renderer for 2D direct detection reach & neutrino fog
├── direct_detection_widget.css  # Styles for direct detection parameter plane
├── coannihilation_widget.js     # D3 renderer for SUSY co-annihilation Boltzmann solver
├── coannihilation_widget.css    # Styles for co-annihilation curves & relic readout
├── portal_exclusion_widget.js   # D3 renderer for vector mediator exclusion & neutrino floor
├── portal_exclusion_widget.css  # Styles for dual-panel portal parameter crosshairs
├── displaced_vertex_widget.js   # D3 renderer for LHC radial detector & decay length
└── displaced_vertex_widget.css  # Styles for concentric detector layout & acceptance badges
```

### Using Widgets in a Notebook
```python
from IPython.display import display
from widgets import (
    TangentExplorerWidget,
    ConcavityExplorerWidget,
    MultiOrderAnalyzerWidget,
    GalaxyRotationWidget,
    FreezeOutWidget,
    DirectDetectionWidget,
    CoAnnihilationWidget,
    PortalExclusionWidget,
    DisplacedVertexWidget,
)
```

---

## 🤖 Instructions for AI Agents

For autonomous agents upgrading notebooks or authoring new interactive simulations, consult **[`AGENTS.md`](file:///Users/leonid/src/mcp-notebook/AGENTS.md)**. It contains:
- Complete widget authoring contracts (Python + JavaScript + CSS)
- Troubleshooting rules for JupyterLab RTC environments
- Verification commands and testing protocols
