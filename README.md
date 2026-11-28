# Interactive STEM Learning & Notebook Laboratory
*Making complex STEM concepts intuitive through real-time interactivity, AI co-pilots, and dynamic simulation.*

This repository is built specifically to **make learning STEM easier and more intuitive** by turning static derivations and equations into responsive, interactive visual laboratories. As part of **[Project Cinderblock](https://github.com/project-cinderblock)**, this environment is architected from the ground up for seamless **LLM integration via a "batteries-included" Model Context Protocol (MCP) server**. 

By pairing symbolic mathematics (**SymPy**), scientific numerical computing (**NumPy**), and instant 60 FPS in-notebook interactive widgets (**Anywidget** + **D3.js**) with real-time JupyterLab synchronization, AI agents can co-pilot learning alongside students and researchers—generating, modifying, and stepping through rich computational experiments on the fly.

---

## 🧱 Project Cinderblock & The LLM/MCP Learning Pipeline

In traditional STEM education, complex mathematics and theoretical physics are locked behind dense notation and static textbook diagrams. **Project Cinderblock** unlocks these topics by using autonomous research agents and interactive computational environments to adapt content directly to learner needs.

```mermaid
flowchart LR
    subgraph Upstream["Project Cinderblock Research Engine"]
        P["physicist<br/>(Theoretical Physics Engine)"] -->|Generates Deep Technical Report| PM["physicist-mcp<br/>(MCP Delivery Server)"]
    end

    subgraph Agent["LLM Agent Co-Pilot"]
        PM -->|MCP Tool Calls| LLM["LLM Agent<br/>(Claude / OpenCode / Antigravity / Cursor)"]
    end

    subgraph NotebookLab["Interactive STEM Notebook Lab"]
        LLM <-->|"jupyter-mcp-server<br/>(Live RTC Cell Execution & Inspection)"| JL["JupyterLab + Y-Doc RTC"]
        JL --> W["60 FPS Anywidget + D3.js<br/>(Interactive STEM Explorers)"]
    end
```

### How the Pipeline Works:
1. **Automated Knowledge Synthesis**: Research agents like [**`project-cinderblock/physicist`**](https://github.com/project-cinderblock/physicist) solve foundational field equations, compute cosmological relic abundances, and synthesize cutting-edge literature into comprehensive theoretical reports.
2. **Standardized Agent Delivery via MCP**: The [**`project-cinderblock/physicist-mcp`**](https://github.com/project-cinderblock/physicist-mcp) server delivers these reports directly into an LLM's context window.
3. **Interactive Translation & Co-Piloting**: The LLM connects to this notebook repository via **`jupyter-mcp-server`** (a Model Context Protocol server for JupyterLab). The model can read the student's notebook, inspect execution outputs, run symbolic derivations, and instantiate interactive 60 FPS D3 widgets tailored to the student's background—bridging the gap between conceptual intuition and graduate-level physics.

---

## 🚀 Quickstart & "Batteries-Included" MCP Setup

### 1. Prerequisites
- macOS or Linux with **Python 3.10+** (tested on Python 3.12 and 3.15)
- Modern web browser (Chrome, Safari, Firefox, or Edge)

### 2. Virtual Environment Setup
```bash
# Clone the repository
git clone https://github.com/leouofa/mcp-notebook.git
cd mcp-notebook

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

### 4. Configure Your LLM Client (MCP Server Setup)

To allow your AI coding assistant (Claude Code, Cursor, OpenCode, Antigravity, etc.) to read and drive notebooks in real time, configure the local `jupyter-mcp-server`. 

*(Note: Configuration files such as `.mcp.json` and `opencode.json` are listed in `.gitignore` to prevent committing local file system paths and personal session tokens. Set them up manually using the templates below.)*

#### A. Standard MCP Clients (`.mcp.json`)
*Compatible with Claude Code, Cursor, Antigravity, and other MCP-compliant agents.*

Create a `.mcp.json` file in the root of this repository:

```json
{
  "mcpServers": {
    "jupyter": {
      "command": "/ABSOLUTE/PATH/TO/mcp-notebook/venv/bin/jupyter-mcp-server",
      "args": [
        "start"
      ],
      "env": {
        "JUPYTER_URL": "http://localhost:8888",
        "JUPYTER_TOKEN": "MY_TOKEN",
        "ALLOW_IMG_OUTPUT": "true"
      }
    }
  }
}
```

> [!TIP]
> You can quickly generate `.mcp.json` with your active directory path by running:
> ```bash
> cat <<EOF > .mcp.json
> {
>   "mcpServers": {
>     "jupyter": {
>       "command": "$(pwd)/venv/bin/jupyter-mcp-server",
>       "args": ["start"],
>       "env": {
>         "JUPYTER_URL": "http://localhost:8888",
>         "JUPYTER_TOKEN": "MY_TOKEN",
>         "ALLOW_IMG_OUTPUT": "true"
>       }
>     }
>   }
> }
> EOF
> ```

#### B. OpenCode Configuration (`opencode.json`)
Create `opencode.json` in the root of this repository:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "jupyter": {
        "type": "local",
        "command": [
          "/ABSOLUTE/PATH/TO/mcp-notebook/venv/bin/jupyter-mcp-server",
          "start"
        ],
        "environment": {
          "JUPYTER_URL": "http://localhost:8888",
          "JUPYTER_TOKEN": "MY_TOKEN",
          "ALLOW_IMG_OUTPUT": "true"
        }
      }
    }
  }
}
```

Once connected, your LLM assistant can view notebook state, run code cells, generate derivative plots, and inject interactive widgets directly through MCP tool calls.

---

## 📚 Interactive STEM Notebook Examples

This repository features three interactive computational notebooks designed to illustrate how dynamic visual exploration accelerates STEM learning:

| Notebook | Focus Area | Pedagogical Level | Key Interactive Features |
| :--- | :--- | :--- | :--- |
| [`calculus_derivatives_orders_1_to_3.ipynb`](file:///Users/leonid/src/mcp-notebook/calculus_derivatives_orders_1_to_3.ipynb) | Calculus & Kinematics | Foundational STEM | • Tangent line & velocity scrubber<br>• Concavity shading & inflection detector<br>• 4-panel synchronized multi-order crosshair |
| [`dark_matter_and_secret_portals_explained.ipynb`](file:///Users/leonid/src/mcp-notebook/dark_matter_and_secret_portals_explained.ipynb) | Dark Matter & Secret Portals | Intuitive / Educational Explainer | • Galaxy rotation curve & halo mass scrubber<br>• Popcorn freeze-out & WIMP miracle toy model<br>• Underground billiard direct detection simulator |
| [`susy_dark_matter_portals_report3.ipynb`](file:///Users/leonid/src/mcp-notebook/susy_dark_matter_portals_report3.ipynb) | Supersymmetric Dark Sectors | Advanced / Research-Grade | • Co-annihilation Boltzmann numerical solver<br>• Vector mediator collider vs. direct detection bounds<br>• Concentric displaced vertex collider simulator |

---

### Category 1: Foundational STEM — Calculus & Kinematics

#### [`calculus_derivatives_orders_1_to_3.ipynb`](file:///Users/leonid/src/mcp-notebook/calculus_derivatives_orders_1_to_3.ipynb)
Calculus is the mathematical foundation of physics and engineering, but learners often struggle to connect algebraic differentiation with physical motion. This notebook bridges that intuition through three progressive, 60 FPS interactive modules:
- **Order 1 (Velocity & Tangents)**: Scrub through positions on curves while watching dynamic tangent lines, instantaneous velocity readouts, and critical zero-velocity points update at 60 FPS (`TangentExplorerWidget`).
- **Order 2 (Acceleration & Concavity)**: Visualizes the second derivative with live concavity region shading (concave up vs. down) and tracks inflection points where curvature vanishes (`ConcavityExplorerWidget`).
- **Order 3 (Jerk & Higher Orders)**: Synchronized 4-panel analyzer with a unified crosshair linking position $f(x)$, velocity $f'(x)$, acceleration $f''(x)$, and jerk $f'''(x)$ for arbitrary SymPy polynomial expressions (`MultiOrderAnalyzerWidget`).

---

### Category 2: Project Cinderblock Physics Pipeline — Dark Matter Portals (Accessible vs. Advanced)

Both dark matter notebooks originated from an in-depth theoretical report produced by the [**`project-cinderblock/physicist`**](https://github.com/project-cinderblock/physicist) physics research agent and delivered via [**`project-cinderblock/physicist-mcp`**](https://github.com/project-cinderblock/physicist-mcp). 

Demonstrating the power of LLM-assisted learning, the original complex theoretical physics output was adapted into **two complementary learning tracks**:

| Feature / Dimension | Accessible Explainer: `dark_matter_and_secret_portals_explained.ipynb` | Advanced Theoretical Report: `susy_dark_matter_portals_report3.ipynb` |
| :--- | :--- | :--- |
| **Target Audience** | Undergraduates, science enthusiasts, early STEM students | Graduate students, particle physicists, dark matter researchers |
| **Pedagogical Strategy** | Everyday analogies (e.g., sticky popcorn popping in an expanding room, billiard balls) | Exact Lagrangian field theory, Boltzmann differential equations, branching ratios |
| **Mathematical Rigor** | Intuitive algebraic scaling laws and qualitative behavior | Exact SUSY mass splittings $\Delta m = m_{\tilde{\chi}_1^\pm} - m_{\tilde{\chi}_1^0}$, matrix elements, mixing angles |
| **Module 1: Astrophysical Evidence** | **Galaxy Rotation Curves**: Real-time slider separating visible stellar mass vs. dark matter halo contributions (`GalaxyRotationWidget`). | **Cosmological Relic Density**: Exact numerical solver for co-annihilation channels and Sommerfeld enhancement bounds. |
| **Module 2: Relic Freeze-Out** | **Popcorn WIMP Miracle**: Interactive slider for dark matter "stickiness" demonstrating early vs. late freeze-out (`FreezeOutWidget`). | **Co-Annihilation Boltzmann Solver**: Live sliders for neutralino mass $m_\chi$ and mass degeneracy $\Delta m$ solving $\Omega_\chi h^2$ (`CoAnnihilationWidget`). |
| **Module 3: Experimental Detection** | **Underground Direct Detection**: Parameter space explorer mapping recoil sensitivity against the "neutrino fog" (`DirectDetectionWidget`). | **Vector Portal & Collider Exclusions**: Dual-panel parameter space exploring mediator mass $m_{A'}$ vs. kinetic mixing $\epsilon$ (`PortalExclusionWidget`). |
| **Module 4: Laboratory Collider Signatures** | Conceptual overview of accelerator searches and missing energy signatures. | **Displaced Vertex Simulator**: Concentric multi-layer LHC detector tracking long-lived dark photon decays and geometric acceptance (`DisplacedVertexWidget`). |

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
