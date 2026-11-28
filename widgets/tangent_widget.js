import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "tangent-widget-container";
    el.appendChild(container);

    const xVals = model.get("x_vals") || [];
    const yVals = model.get("y_vals") || [];
    const fPrimeVals = model.get("f_prime_vals") || [];
    const critPts = model.get("crit_pts") || [];
    const formulaF = model.get("formula_f") || "f(x)";
    const formulaFPrime = model.get("formula_f_prime") || "f'(x)";
    let x0 = model.get("x0") !== undefined ? model.get("x0") : (xVals[0] + xVals[xVals.length - 1]) / 2;

    const xMin = xVals.length ? d3.min(xVals) : -4;
    const xMax = xVals.length ? d3.max(xVals) : 4;

    // Helper: interpolate y and f' at any x
    function interpolate(x, xs, ys) {
      if (xs.length === 0) return 0;
      if (x <= xs[0]) return ys[0];
      if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
      const bisect = d3.bisector(d => d).left;
      const idx = bisect(xs, x);
      const xA = xs[idx - 1], xB = xs[idx];
      const yA = ys[idx - 1], yB = ys[idx];
      const t = (x - xA) / (xB - xA);
      return yA + t * (yB - yA);
    }

    // Top control bar
    const controls = document.createElement("div");
    controls.className = "tangent-controls";
    controls.innerHTML = `
      <div class="tangent-slider-group">
        <label for="x0-slider">Inspection Point <i>x₀</i>:</label>
        <input type="range" class="tangent-slider" id="x0-slider" min="${xMin}" max="${xMax}" step="0.02" value="${x0.toFixed(2)}">
      </div>
      <div class="tangent-stats-card">
        <div class="tangent-stat-badge">x₀ = <strong id="val-x0">${x0.toFixed(2)}</strong></div>
        <div class="tangent-stat-badge">f(x₀) = <strong id="val-f0">${interpolate(x0, xVals, yVals).toFixed(2)}</strong></div>
        <div class="tangent-stat-badge">Slope m = f'(x₀) = <strong id="val-m0">${interpolate(x0, xVals, fPrimeVals).toFixed(2)}</strong></div>
        <div id="dir-badge" class="tangent-dir-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const slider = controls.querySelector("#x0-slider");
    const valX0 = controls.querySelector("#val-x0");
    const valF0 = controls.querySelector("#val-f0");
    const valM0 = controls.querySelector("#val-m0");
    const dirBadge = controls.querySelector("#dir-badge");

    // Charts Container
    const chartsRow = document.createElement("div");
    chartsRow.className = "tangent-charts-row";
    chartsRow.innerHTML = `
      <div class="tangent-chart-panel" id="panel-fx">
        <div class="tangent-chart-title">Curve & Tangent Line: <i>${formulaF}</i></div>
      </div>
      <div class="tangent-chart-panel" id="panel-fprime">
        <div class="tangent-chart-title">Derivative & Slope: <i>${formulaFPrime}</i></div>
      </div>
    `;
    container.appendChild(chartsRow);

    // D3 Setup for Panel 1 (f(x)) and Panel 2 (f'(x))
    const margin = { top: 20, right: 25, bottom: 35, left: 45 };
    const width = 360 - margin.left - margin.right;
    const height = 260 - margin.top - margin.bottom;

    // SVG 1: f(x)
    const svg1 = d3.select(chartsRow.querySelector("#panel-fx"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "tangent-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // SVG 2: f'(x)
    const svg2 = d3.select(chartsRow.querySelector("#panel-fprime"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "tangent-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    const xScale = d3.scaleLinear().domain([xMin, xMax]).range([0, width]);

    const yMin1 = d3.min(yVals), yMax1 = d3.max(yVals);
    const pad1 = (yMax1 - yMin1) * 0.1 || 2;
    const yScale1 = d3.scaleLinear().domain([yMin1 - pad1, yMax1 + pad1]).range([height, 0]);

    const yMin2 = d3.min(fPrimeVals), yMax2 = d3.max(fPrimeVals);
    const pad2 = (yMax2 - yMin2) * 0.1 || 2;
    const yScale2 = d3.scaleLinear().domain([yMin2 - pad2, yMax2 + pad2]).range([height, 0]);

    // Gridlines & Axes 1
    svg1.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale1).tickSize(-width).tickFormat(""));
    svg1.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""));

    svg1.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(6));
    svg1.append("g")
      .call(d3.axisLeft(yScale1).ticks(6));

    // Zero axes
    if (yScale1.domain()[0] <= 0 && yScale1.domain()[1] >= 0) {
      svg1.append("line")
        .attr("x1", 0).attr("x2", width)
        .attr("y1", yScale1(0)).attr("y2", yScale1(0))
        .attr("stroke", "#9ca3af").attr("stroke-dasharray", "2,2");
    }

    // Gridlines & Axes 2
    svg2.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale2).tickSize(-width).tickFormat(""));
    svg2.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).tickFormat(""));

    svg2.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(6));
    svg2.append("g")
      .call(d3.axisLeft(yScale2).ticks(6));

    // Critical line y = 0 on f'(x)
    if (yScale2.domain()[0] <= 0 && yScale2.domain()[1] >= 0) {
      svg2.append("line")
        .attr("x1", 0).attr("x2", width)
        .attr("y1", yScale2(0)).attr("y2", yScale2(0))
        .attr("stroke", "#dc2626")
        .attr("stroke-width", 1.5)
        .attr("stroke-dasharray", "3,3");
    }

    // Curve Line f(x)
    const line1 = d3.line()
      .x((d, i) => xScale(xVals[i]))
      .y(d => yScale1(d))
      .curve(d3.curveMonotoneX);

    svg1.append("path")
      .datum(yVals)
      .attr("fill", "none")
      .attr("stroke", "#2563eb")
      .attr("stroke-width", 2.5)
      .attr("d", line1);

    // Curve Line f'(x)
    const line2 = d3.line()
      .x((d, i) => xScale(xVals[i]))
      .y(d => yScale2(d))
      .curve(d3.curveMonotoneX);

    svg2.append("path")
      .datum(fPrimeVals)
      .attr("fill", "none")
      .attr("stroke", "#dc2626")
      .attr("stroke-width", 2.2)
      .attr("d", line2);

    // Critical points on both plots
    critPts.forEach(pt => {
      const yPt = interpolate(pt, xVals, yVals);
      svg1.append("circle")
        .attr("cx", xScale(pt))
        .attr("cy", yScale1(yPt))
        .attr("r", 4.5)
        .attr("fill", "#ffffff")
        .attr("stroke", "#9333ea")
        .attr("stroke-width", 2);

      svg2.append("circle")
        .attr("cx", xScale(pt))
        .attr("cy", yScale2(0))
        .attr("r", 4.5)
        .attr("fill", "#9333ea")
        .attr("stroke", "#ffffff")
        .attr("stroke-width", 1.5);
    });

    // Dynamic Tangent Line on f(x)
    const tangentPath = svg1.append("line")
      .attr("stroke", "#059669")
      .attr("stroke-width", 2.5)
      .attr("stroke-dasharray", "4,3");

    // Dynamic Point Indicator on f(x)
    const currentDot1 = svg1.append("circle")
      .attr("r", 6)
      .attr("fill", "#059669")
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    // Dynamic Cursor on f'(x)
    const currentCursor2 = svg2.append("line")
      .attr("y1", 0)
      .attr("y2", height)
      .attr("stroke", "#6b7280")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "2,2");

    const currentDot2 = svg2.append("circle")
      .attr("r", 6)
      .attr("fill", "#dc2626")
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    // Update function for point x0
    function updatePoint(newX0, triggerModelSave = false) {
      x0 = Math.max(xMin, Math.min(xMax, newX0));
      const y0 = interpolate(x0, xVals, yVals);
      const m0 = interpolate(x0, xVals, fPrimeVals);

      slider.value = x0.toFixed(2);
      valX0.textContent = x0.toFixed(2);
      valF0.textContent = y0.toFixed(2);
      valM0.textContent = m0.toFixed(2);

      if (Math.abs(m0) < 0.25) {
        dirBadge.className = "tangent-dir-badge critical";
        dirBadge.textContent = "Stationary / Extrema (m ≈ 0)";
      } else if (m0 > 0) {
        dirBadge.className = "tangent-dir-badge increasing";
        dirBadge.textContent = "Strictly Increasing (m > 0)";
      } else {
        dirBadge.className = "tangent-dir-badge decreasing";
        dirBadge.textContent = "Strictly Decreasing (m < 0)";
      }

      // Update tangent segment around x0
      const deltaX = (xMax - xMin) * 0.18;
      const xTan1 = x0 - deltaX;
      const xTan2 = x0 + deltaX;
      const yTan1 = m0 * (xTan1 - x0) + y0;
      const yTan2 = m0 * (xTan2 - x0) + y0;

      tangentPath
        .attr("x1", xScale(xTan1))
        .attr("y1", yScale1(yTan1))
        .attr("x2", xScale(xTan2))
        .attr("y2", yScale1(yTan2));

      currentDot1
        .attr("cx", xScale(x0))
        .attr("cy", yScale1(y0));

      currentCursor2
        .attr("x1", xScale(x0))
        .attr("x2", xScale(x0));

      currentDot2
        .attr("cx", xScale(x0))
        .attr("cy", yScale2(m0));

      if (triggerModelSave) {
        model.set("x0", x0);
        model.save_changes();
      }
    }

    // Initial render
    updatePoint(x0);

    // Event listener on slider
    slider.addEventListener("input", (e) => {
      updatePoint(parseFloat(e.target.value), true);
    });

    // Drag / click on SVG 1 or SVG 2
    function handlePlotInteraction(svgElement) {
      svgElement.on("mousemove click touchmove", function (event) {
        if (event.buttons !== 1 && event.type !== "click" && event.type !== "touchmove") return;
        const [mx] = d3.pointer(event);
        const mappedX = xScale.invert(mx);
        updatePoint(mappedX, true);
      });
    }

    handlePlotInteraction(svg1);
    handlePlotInteraction(svg2);

    // Model listener
    model.on("change:x0", () => {
      const modelX = model.get("x0");
      if (Math.abs(modelX - x0) > 0.01) {
        updatePoint(modelX, false);
      }
    });
  }
};
