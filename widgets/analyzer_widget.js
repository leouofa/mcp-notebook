import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "analyzer-widget-container";
    el.appendChild(container);

    let exprStr = model.get("expr_str") || "x**4 - 4*x**2 + x";
    let xVals = model.get("x_vals") || [];
    let yF = model.get("y_f") || [];
    let yF1 = model.get("y_f1") || [];
    let yF2 = model.get("y_f2") || [];
    let yF3 = model.get("y_f3") || [];
    let critPts = model.get("crit_pts") || [];
    let inflectionPts = model.get("inflection_pts") || [];
    let errorMsg = model.get("error_msg") || "";

    // Header & Input
    const header = document.createElement("div");
    header.className = "analyzer-header";
    header.innerHTML = `
      <div class="analyzer-input-row">
        <label for="analyzer-input-expr">Function <i>f(x)</i>:</label>
        <input type="text" class="analyzer-input" id="analyzer-input-expr" value="${exprStr}" placeholder="e.g. x**4 - 4*x**2 + x">
        <button class="analyzer-btn" id="analyzer-submit-btn">Analyze Function</button>
      </div>
      <div class="analyzer-presets">
        <span>Presets:</span>
        <button class="preset-pill" data-expr="x**3 - 3*x**2 - 9*x + 5">Cubic</button>
        <button class="preset-pill" data-expr="x**4 - 4*x**2 + x">Quartic Double-Well</button>
        <button class="preset-pill" data-expr="x**5 - 5*x**3 + 4*x">Quintic Wave</button>
        <button class="preset-pill" data-expr="sin(x) + 0.5*cos(2*x)">Trigonometric Combo</button>
      </div>
      <div class="analyzer-error" id="analyzer-err-box">${errorMsg}</div>
      <div class="analyzer-readout-bar" id="analyzer-readouts">
        <div class="readout-item">x: <strong id="ro-x">—</strong></div>
        <div class="readout-item">f(x): <strong id="ro-f0">—</strong></div>
        <div class="readout-item">f'(x): <strong id="ro-f1">—</strong></div>
        <div class="readout-item">f''(x): <strong id="ro-f2">—</strong></div>
        <div class="readout-item">f'''(x): <strong id="ro-f3">—</strong></div>
      </div>
    `;
    container.appendChild(header);

    const inputExpr = header.querySelector("#analyzer-input-expr");
    const submitBtn = header.querySelector("#analyzer-submit-btn");
    const errBox = header.querySelector("#analyzer-err-box");
    const presetPills = header.querySelectorAll(".preset-pill");

    const roX = header.querySelector("#ro-x");
    const roF0 = header.querySelector("#ro-f0");
    const roF1 = header.querySelector("#ro-f1");
    const roF2 = header.querySelector("#ro-f2");
    const roF3 = header.querySelector("#ro-f3");

    // Stack container for 4 plots
    const stackContainer = document.createElement("div");
    stackContainer.className = "analyzer-stack-container";
    container.appendChild(stackContainer);

    function submitExpression(expr) {
      if (!expr || expr.trim() === "") return;
      inputExpr.value = expr.trim();
      model.set("expr_str", expr.trim());
      model.save_changes();
    }

    submitBtn.addEventListener("click", () => submitExpression(inputExpr.value));
    inputExpr.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitExpression(inputExpr.value);
    });

    presetPills.forEach(pill => {
      pill.addEventListener("click", () => {
        submitExpression(pill.getAttribute("data-expr"));
      });
    });

    // Helper: interpolate
    function interpolate(x, xs, ys) {
      if (!xs || xs.length === 0 || !ys || ys.length === 0) return 0;
      if (x <= xs[0]) return ys[0];
      if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
      const bisect = d3.bisector(d => d).left;
      const idx = bisect(xs, x);
      const xA = xs[idx - 1], xB = xs[idx];
      const yA = ys[idx - 1], yB = ys[idx];
      const t = (xB === xA) ? 0 : (x - xA) / (xB - xA);
      return yA + t * (yB - yA);
    }

    // Render 4 panels
    function renderPanels() {
      stackContainer.innerHTML = "";
      if (!xVals || xVals.length === 0) return;

      const xMin = d3.min(xVals);
      const xMax = d3.max(xVals);

      const margin = { top: 15, right: 25, bottom: 20, left: 55 };
      const totalWidth = 720;
      const width = totalWidth - margin.left - margin.right;
      const height = 110;

      const panelsConfig = [
        {
          id: "panel-0",
          title: "Order 0: f(x) [Original Curve]",
          yData: yF,
          strokeColor: "#2563eb",
          fillType: "none",
          hasPoints: true
        },
        {
          id: "panel-1",
          title: "Order 1: f'(x) [Slope / Velocity]",
          yData: yF1,
          strokeColor: "#dc2626",
          fillType: "bipolar",
          fillPos: "#3b82f6",
          fillNeg: "#f97316"
        },
        {
          id: "panel-2",
          title: "Order 2: f''(x) [Concavity / Acceleration]",
          yData: yF2,
          strokeColor: "#d97706",
          fillType: "bipolar",
          fillPos: "#22c55e",
          fillNeg: "#ef4444"
        },
        {
          id: "panel-3",
          title: "Order 3: f'''(x) [Curvature Shift / Jerk]",
          yData: yF3,
          strokeColor: "#7c3aed",
          fillType: "single",
          fillColor: "#8b5cf6"
        }
      ];

      const xScale = d3.scaleLinear().domain([xMin, xMax]).range([0, width]);
      const hairlines = [];
      const dots = [];

      panelsConfig.forEach((cfg, pIdx) => {
        const panelDiv = document.createElement("div");
        panelDiv.className = "analyzer-panel";
        panelDiv.id = cfg.id;

        const titleDiv = document.createElement("div");
        titleDiv.className = "analyzer-panel-title";
        titleDiv.textContent = cfg.title;
        panelDiv.appendChild(titleDiv);

        stackContainer.appendChild(panelDiv);

        const svg = d3.select(panelDiv)
          .append("svg")
          .attr("viewBox", `0 0 ${totalWidth} ${height + margin.top + margin.bottom}`)
          .attr("class", "analyzer-svg")
          .append("g")
          .attr("transform", `translate(${margin.left},${margin.top})`);

        const yMin = d3.min(cfg.yData);
        const yMax = d3.max(cfg.yData);
        const pad = (yMax - yMin) * 0.12 || 1;
        const yScale = d3.scaleLinear().domain([yMin - pad, yMax + pad]).range([height, 0]);

        // Gridlines
        svg.append("g").attr("class", "grid")
          .call(d3.axisLeft(yScale).tickSize(-width).ticks(4).tickFormat(""));

        // Axes
        svg.append("g")
          .call(d3.axisLeft(yScale).ticks(4));

        if (pIdx === panelsConfig.length - 1) {
          svg.append("g")
            .attr("transform", `translate(0,${height})`)
            .call(d3.axisBottom(xScale).ticks(8));
        } else {
          svg.append("g")
            .attr("transform", `translate(0,${height})`)
            .call(d3.axisBottom(xScale).ticks(8).tickFormat(""));
        }

        // Zero line
        if (yScale.domain()[0] <= 0 && yScale.domain()[1] >= 0) {
          svg.append("line")
            .attr("x1", 0).attr("x2", width)
            .attr("y1", yScale(0)).attr("y2", yScale(0))
            .attr("stroke", "#64748b")
            .attr("stroke-width", 1)
            .attr("stroke-dasharray", "2,2");
        }

        const dataPts = xVals.map((x, i) => ({ x: x, y: cfg.yData[i] }));

        // Shading fills
        if (cfg.fillType === "bipolar") {
          const areaPos = d3.area()
            .defined(d => d.y >= 0)
            .x(d => xScale(d.x))
            .y0(yScale(0))
            .y1(d => yScale(d.y));

          const areaNeg = d3.area()
            .defined(d => d.y <= 0)
            .x(d => xScale(d.x))
            .y0(yScale(0))
            .y1(d => yScale(d.y));

          svg.append("path")
            .datum(dataPts)
            .attr("fill", cfg.fillPos)
            .attr("fill-opacity", 0.15)
            .attr("d", areaPos);

          svg.append("path")
            .datum(dataPts)
            .attr("fill", cfg.fillNeg)
            .attr("fill-opacity", 0.15)
            .attr("d", areaNeg);
        } else if (cfg.fillType === "single") {
          const areaSingle = d3.area()
            .x(d => xScale(d.x))
            .y0(yScale(0))
            .y1(d => yScale(d.y));

          svg.append("path")
            .datum(dataPts)
            .attr("fill", cfg.fillColor)
            .attr("fill-opacity", 0.12)
            .attr("d", areaSingle);
        }

        // Curve line
        const lineGen = d3.line()
          .x(d => xScale(d.x))
          .y(d => yScale(d.y))
          .curve(d3.curveMonotoneX);

        svg.append("path")
          .datum(dataPts)
          .attr("fill", "none")
          .attr("stroke", cfg.strokeColor)
          .attr("stroke-width", 2)
          .attr("d", lineGen);

        // Highlight critical & inflection points on Order 0 panel
        if (cfg.hasPoints) {
          critPts.forEach(pt => {
            const yPt = interpolate(pt, xVals, yF);
            svg.append("circle")
              .attr("cx", xScale(pt))
              .attr("cy", yScale(yPt))
              .attr("r", 4.5)
              .attr("fill", "#ffffff")
              .attr("stroke", "#dc2626")
              .attr("stroke-width", 2);
          });
          inflectionPts.forEach(pt => {
            const yPt = interpolate(pt, xVals, yF);
            svg.append("polygon")
              .attr("points", `
                ${xScale(pt)},${yScale(yPt) - 6}
                ${xScale(pt) + 5},${yScale(yPt)}
                ${xScale(pt)},${yScale(yPt) + 6}
                ${xScale(pt) - 5},${yScale(yPt)}
              `)
              .attr("fill", "#ea580c")
              .attr("stroke", "#ffffff")
              .attr("stroke-width", 1.5);
          });
        }

        // Synchronized hairline line
        const hairline = svg.append("line")
          .attr("y1", 0).attr("y2", height)
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 1.5)
          .attr("stroke-dasharray", "3,2")
          .style("opacity", 0);
        hairlines.push(hairline);

        // Synchronized point dot
        const dot = svg.append("circle")
          .attr("r", 5)
          .attr("fill", cfg.strokeColor)
          .attr("stroke", "#ffffff")
          .attr("stroke-width", 1.5)
          .style("opacity", 0);
        dots.push({ dot: dot, yScale: yScale, yData: cfg.yData });

        // Synchronized mouse movement
        svg.append("rect")
          .attr("width", width)
          .attr("height", height)
          .attr("fill", "transparent")
          .on("mousemove", function (event) {
            const [mx] = d3.pointer(event);
            const curX = xScale.invert(mx);
            syncCrosshair(curX);
          })
          .on("mouseleave", function () {
            hairlines.forEach(h => h.style("opacity", 0));
            dots.forEach(d => d.dot.style("opacity", 0));
            roX.textContent = "—";
            roF0.textContent = "—";
            roF1.textContent = "—";
            roF2.textContent = "—";
            roF3.textContent = "—";
          });
      });

      function syncCrosshair(x) {
        if (x < xMin || x > xMax) return;
        const cx = xScale(x);
        hairlines.forEach(h => {
          h.attr("x1", cx).attr("x2", cx).style("opacity", 1);
        });

        dots.forEach(d => {
          const cyVal = interpolate(x, xVals, d.yData);
          d.dot
            .attr("cx", cx)
            .attr("cy", d.yScale(cyVal))
            .style("opacity", 1);
        });

        roX.textContent = x.toFixed(2);
        roF0.textContent = interpolate(x, xVals, yF).toFixed(2);
        roF1.textContent = interpolate(x, xVals, yF1).toFixed(2);
        roF2.textContent = interpolate(x, xVals, yF2).toFixed(2);
        roF3.textContent = interpolate(x, xVals, yF3).toFixed(2);
      }
    }

    renderPanels();

    // Model listener for updates when Python recomputes derivatives
    model.on("change:y_f", () => {
      xVals = model.get("x_vals") || [];
      yF = model.get("y_f") || [];
      yF1 = model.get("y_f1") || [];
      yF2 = model.get("y_f2") || [];
      yF3 = model.get("y_f3") || [];
      critPts = model.get("crit_pts") || [];
      inflectionPts = model.get("inflection_pts") || [];
      errorMsg = model.get("error_msg") || "";

      if (errorMsg) {
        errBox.textContent = errorMsg;
        errBox.style.display = "block";
      } else {
        errBox.style.display = "none";
      }

      renderPanels();
    });
  }
};
