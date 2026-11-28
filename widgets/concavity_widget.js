import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "concavity-widget-container";
    el.appendChild(container);

    const xVals = model.get("x_vals") || [];
    const yVals = model.get("y_vals") || [];
    const fDoublePrimeVals = model.get("f_double_prime_vals") || [];
    const fPrimeVals = model.get("f_prime_vals") || [];
    const inflectionPts = model.get("inflection_pts") || [];
    const critPts = model.get("crit_pts") || [];
    const formulaF = model.get("formula_f") || "f(x)";
    const formulaF2 = model.get("formula_f2") || "f''(x)";
    let x0 = model.get("x0") !== undefined ? model.get("x0") : (inflectionPts[0] !== undefined ? inflectionPts[0] : 0);

    const xMin = xVals.length ? d3.min(xVals) : -4;
    const xMax = xVals.length ? d3.max(xVals) : 4;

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
    controls.className = "concavity-controls";
    controls.innerHTML = `
      <div class="concavity-slider-group">
        <label for="concavity-x0-slider">Test Point <i>x₀</i>:</label>
        <input type="range" class="concavity-slider" id="concavity-x0-slider" min="${xMin}" max="${xMax}" step="0.02" value="${x0.toFixed(2)}">
      </div>
      <div class="concavity-stats-card">
        <div class="concavity-stat-badge">x₀ = <strong id="val-c-x0">${x0.toFixed(2)}</strong></div>
        <div class="concavity-stat-badge">f(x₀) = <strong id="val-c-f0">${interpolate(x0, xVals, yVals).toFixed(2)}</strong></div>
        <div class="concavity-stat-badge">f''(x₀) = <strong id="val-c-f2">${interpolate(x0, xVals, fDoublePrimeVals).toFixed(2)}</strong></div>
        <div id="concavity-badge" class="concavity-state-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const slider = controls.querySelector("#concavity-x0-slider");
    const valX0 = controls.querySelector("#val-c-x0");
    const valF0 = controls.querySelector("#val-c-f0");
    const valF2 = controls.querySelector("#val-c-f2");
    const stateBadge = controls.querySelector("#concavity-badge");

    // Charts Container
    const chartsRow = document.createElement("div");
    chartsRow.className = "concavity-charts-row";
    chartsRow.innerHTML = `
      <div class="concavity-chart-panel" id="panel-concavity-fx">
        <div class="concavity-chart-title">Concavity Regions on <i>${formulaF}</i></div>
      </div>
      <div class="concavity-chart-panel" id="panel-concavity-f2">
        <div class="concavity-chart-title">Second Derivative: <i>${formulaF2}</i></div>
      </div>
    `;
    container.appendChild(chartsRow);

    const margin = { top: 20, right: 25, bottom: 35, left: 45 };
    const width = 360 - margin.left - margin.right;
    const height = 260 - margin.top - margin.bottom;

    // SVG 1: f(x) with concavity fills
    const svg1 = d3.select(chartsRow.querySelector("#panel-concavity-fx"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "concavity-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // SVG 2: f''(x)
    const svg2 = d3.select(chartsRow.querySelector("#panel-concavity-f2"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "concavity-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    const xScale = d3.scaleLinear().domain([xMin, xMax]).range([0, width]);

    const yMin1 = d3.min(yVals), yMax1 = d3.max(yVals);
    const pad1 = (yMax1 - yMin1) * 0.1 || 2;
    const yScale1 = d3.scaleLinear().domain([yMin1 - pad1, yMax1 + pad1]).range([height, 0]);

    const yMin2 = d3.min(fDoublePrimeVals), yMax2 = d3.max(fDoublePrimeVals);
    const pad2 = (yMax2 - yMin2) * 0.15 || 2;
    const yScale2 = d3.scaleLinear().domain([yMin2 - pad2, yMax2 + pad2]).range([height, 0]);

    // Gridlines 1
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

    // Gridlines 2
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

    // Zero line on f''(x)
    if (yScale2.domain()[0] <= 0 && yScale2.domain()[1] >= 0) {
      svg2.append("line")
        .attr("x1", 0).attr("x2", width)
        .attr("y1", yScale2(0)).attr("y2", yScale2(0))
        .attr("stroke", "#4b5563")
        .attr("stroke-width", 1.5)
        .attr("stroke-dasharray", "3,3");
    }

    // Area shading on f(x) for Concave Up (green) and Concave Down (red)
    const pointsData = xVals.map((x, i) => ({
      x: x,
      y: yVals[i],
      f2: fDoublePrimeVals[i]
    }));

    // Generate area path for f''(x) > 0 and f''(x) < 0
    const areaUp = d3.area()
      .defined(d => d.f2 >= 0)
      .x(d => xScale(d.x))
      .y0(yScale1(yMin1 - pad1))
      .y1(d => yScale1(d.y));

    const areaDown = d3.area()
      .defined(d => d.f2 <= 0)
      .x(d => xScale(d.x))
      .y0(yScale1(yMin1 - pad1))
      .y1(d => yScale1(d.y));

    svg1.append("path")
      .datum(pointsData)
      .attr("fill", "#22c55e")
      .attr("fill-opacity", 0.16)
      .attr("d", areaUp);

    svg1.append("path")
      .datum(pointsData)
      .attr("fill", "#ef4444")
      .attr("fill-opacity", 0.16)
      .attr("d", areaDown);

    // Curve Line f(x)
    const line1 = d3.line()
      .x(d => xScale(d.x))
      .y(d => yScale1(d.y))
      .curve(d3.curveMonotoneX);

    svg1.append("path")
      .datum(pointsData)
      .attr("fill", "none")
      .attr("stroke", "#1e3a8a")
      .attr("stroke-width", 2.5)
      .attr("d", line1);

    // Curve Line f''(x)
    const line2 = d3.line()
      .x((d, i) => xScale(xVals[i]))
      .y(d => yScale2(d))
      .curve(d3.curveMonotoneX);

    svg2.append("path")
      .datum(fDoublePrimeVals)
      .attr("fill", "none")
      .attr("stroke", "#ea580c")
      .attr("stroke-width", 2.2)
      .attr("d", line2);

    // Inflection points markers
    inflectionPts.forEach(pt => {
      const yInf = interpolate(pt, xVals, yVals);
      // Diamond marker on f(x)
      svg1.append("polygon")
        .attr("points", `
          ${xScale(pt)},${yScale1(yInf) - 7}
          ${xScale(pt) + 6},${yScale1(yInf)}
          ${xScale(pt)},${yScale1(yInf) + 7}
          ${xScale(pt) - 6},${yScale1(yInf)}
        `)
        .attr("fill", "#a855f7")
        .attr("stroke", "#ffffff")
        .attr("stroke-width", 1.5);

      // On f''(x) zero axis
      svg2.append("circle")
        .attr("cx", xScale(pt))
        .attr("cy", yScale2(0))
        .attr("r", 5)
        .attr("fill", "#a855f7")
        .attr("stroke", "#ffffff")
        .attr("stroke-width", 1.5);
    });

    // Tangent Line on f(x)
    const tangentPath = svg1.append("line")
      .attr("stroke", "#374151")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "3,3");

    // Dynamic Dot 1
    const currentDot1 = svg1.append("circle")
      .attr("r", 6)
      .attr("fill", "#ea580c")
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    // Cursor 2
    const currentCursor2 = svg2.append("line")
      .attr("y1", 0)
      .attr("y2", height)
      .attr("stroke", "#6b7280")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "2,2");

    const currentDot2 = svg2.append("circle")
      .attr("r", 6)
      .attr("fill", "#ea580c")
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    function updatePoint(newX0, triggerModelSave = false) {
      x0 = Math.max(xMin, Math.min(xMax, newX0));
      const y0 = interpolate(x0, xVals, yVals);
      const f2Val = interpolate(x0, xVals, fDoublePrimeVals);
      const m0 = interpolate(x0, xVals, fPrimeVals);

      slider.value = x0.toFixed(2);
      valX0.textContent = x0.toFixed(2);
      valF0.textContent = y0.toFixed(2);
      valF2.textContent = f2Val.toFixed(2);

      // Inflection check
      const isInflection = inflectionPts.some(pt => Math.abs(pt - x0) < 0.15) || Math.abs(f2Val) < 0.3;
      if (isInflection) {
        stateBadge.className = "concavity-state-badge inflection";
        stateBadge.textContent = "Inflection Point (f'' ≈ 0) — Tangent Slices Curve";
      } else if (f2Val > 0) {
        stateBadge.className = "concavity-state-badge up";
        stateBadge.textContent = "Concave Up (∪) [f'' > 0] — Holds Water";
      } else {
        stateBadge.className = "concavity-state-badge down";
        stateBadge.textContent = "Concave Down (∩) [f'' < 0] — Sheds Water";
      }

      // Update tangent line
      const deltaX = (xMax - xMin) * 0.16;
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
        .attr("cy", yScale2(f2Val));

      if (triggerModelSave) {
        model.set("x0", x0);
        model.save_changes();
      }
    }

    updatePoint(x0);

    slider.addEventListener("input", (e) => {
      updatePoint(parseFloat(e.target.value), true);
    });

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

    model.on("change:x0", () => {
      const modelX = model.get("x0");
      if (Math.abs(modelX - x0) > 0.01) {
        updatePoint(modelX, false);
      }
    });
  }
};
