import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "direct-det-widget-container";
    el.appendChild(container);

    let mDm = model.get("m_dm") ?? 80.0;
    let logSig = model.get("log_eps") ?? -45.0;

    // Grid for curves
    const mGrid = [];
    for (let l = Math.log10(2.0); l <= Math.log10(5000.0); l += 0.02) {
      mGrid.push(Math.pow(10, l));
    }

    function lzLimit(m) {
      const mu = m * 0.938 / (m + 0.938);
      return 6.5e-48 * Math.pow(mu / 0.916, -2) * (m / 35.0) * Math.exp(5.0 / Math.pow(m, 0.75));
    }

    function supercdmsLimit(m) {
      return 8.0e-44 * Math.pow(m / 5.0, -3.5) + 2.0e-42 * Math.pow(m / 2.0, -6.0) + 1.0e-45;
    }

    function neutrinoFog(m) {
      const solar = 3.0e-45 * Math.exp(-Math.pow((Math.log10(m) - Math.log10(6.0)) / 0.25, 2));
      const atm = 6.0e-50 * Math.pow(m / 40.0, 1.0) + 3.0e-49 / (1.0 + Math.pow(m / 10.0, 1.5));
      return solar + atm;
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "direct-det-controls";
    controls.innerHTML = `
      <div class="direct-det-slider-group">
        <label for="dd-mass-slider">WIMP Mass m_χ: <strong id="lbl-dd-mass">${mDm.toFixed(0)}</strong> GeV</label>
        <input type="range" class="direct-det-slider" id="dd-mass-slider" min="5" max="500" step="5" value="${mDm}">
      </div>
      <div class="direct-det-slider-group">
        <label for="dd-sig-slider">Cross-Section log₁₀(σ_SI): <strong id="lbl-dd-sig">${logSig.toFixed(1)}</strong></label>
        <input type="range" class="direct-det-slider" id="dd-sig-slider" min="-48.0" max="-42.0" step="0.2" value="${logSig}">
      </div>
      <div class="direct-det-stats-card">
        <div class="direct-det-stat-badge">Target (m, σ): <strong id="val-dd-pt">—</strong></div>
        <div id="badge-dd-status" class="direct-det-status-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderMass = controls.querySelector("#dd-mass-slider");
    const sliderSig = controls.querySelector("#dd-sig-slider");
    const lblMass = controls.querySelector("#lbl-dd-mass");
    const lblSig = controls.querySelector("#lbl-dd-sig");
    const valPt = controls.querySelector("#val-dd-pt");
    const badgeStatus = controls.querySelector("#badge-dd-status");

    // D3 Setup
    const margin = { top: 25, right: 30, bottom: 40, left: 65 };
    const width = 680 - margin.left - margin.right;
    const height = 320 - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "direct-det-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLog().domain([2, 5000]).range([0, width]);
    const yScale = d3.scaleLog().domain([1e-49, 1e-41]).range([height, 0]);

    // Gridlines & Axes
    svg.append("g").attr("class", "grid")
      .call(d3.axisLeft(yScale).tickSize(-width).ticks(8).tickFormat(""));
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(-height).ticks(6).tickFormat(""));

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(6, "~s"));
    svg.append("g")
      .call(d3.axisLeft(yScale).ticks(8, "~e"));

    // Axis Labels
    svg.append("text")
      .attr("x", width / 2).attr("y", height + 34)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("WIMP Dark Matter Mass m_χ [GeV]");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2).attr("y", -50)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px").attr("font-weight", "600").attr("fill", "#4b5563")
      .text("SI Cross Section σ_SI [cm²]");

    // Shaded Exclusion Area (Above LZ 2024)
    const areaLz = d3.area()
      .x(d => xScale(d))
      .y0(0)
      .y1(d => yScale(lzLimit(d)));

    svg.append("path")
      .datum(mGrid)
      .attr("fill", "#ef4444")
      .attr("fill-opacity", 0.12)
      .attr("d", areaLz);

    // Shaded Neutrino Fog (Below Neutrino Floor)
    const areaFog = d3.area()
      .x(d => xScale(d))
      .y0(d => yScale(neutrinoFog(d)))
      .y1(height);

    svg.append("path")
      .datum(mGrid)
      .attr("fill", "#f59e0b")
      .attr("fill-opacity", 0.15)
      .attr("d", areaFog);

    // Curves
    const lineGen = (fn) => d3.line()
      .x(d => xScale(d))
      .y(d => yScale(fn(d)))
      .curve(d3.curveMonotoneX)(mGrid);

    // LZ Curve
    svg.append("path").attr("fill", "none").attr("stroke", "#dc2626").attr("stroke-width", 2.2).attr("d", lineGen(lzLimit));
    // SuperCDMS Curve
    svg.append("path").attr("fill", "none").attr("stroke", "#2563eb").attr("stroke-width", 1.8).attr("stroke-dasharray", "3,2").attr("d", lineGen(supercdmsLimit));
    // Neutrino Fog Curve
    svg.append("path").attr("fill", "none").attr("stroke", "#d97706").attr("stroke-width", 2.0).attr("stroke-dasharray", "4,3").attr("d", lineGen(neutrinoFog));

    // Legend
    const legend = svg.append("g").attr("transform", `translate(${width - 230}, 10)`);
    const legItems = [
      { label: "LUX-ZEPLIN 2024 Limit", color: "#dc2626", dash: "none" },
      { label: "SuperCDMS Low-Mass Reach", color: "#2563eb", dash: "3,2" },
      { label: "Solar & Atmospheric Neutrino Fog", color: "#d97706", dash: "4,3" }
    ];
    legItems.forEach((it, idx) => {
      const g = legend.append("g").attr("transform", `translate(0, ${idx * 16})`);
      g.append("line").attr("x1", 0).attr("x2", 20).attr("y1", 0).attr("y2", 0)
        .attr("stroke", it.color).attr("stroke-width", 2).attr("stroke-dasharray", it.dash);
      g.append("text").attr("x", 26).attr("y", 3.5).attr("font-size", "9.5px").attr("fill", "#374151")
        .text(it.label);
    });

    // Crosshairs for active target point
    const crossX = svg.append("line").attr("stroke", "#4b5563").attr("stroke-width", 1).attr("stroke-dasharray", "2,2");
    const crossY = svg.append("line").attr("stroke", "#4b5563").attr("stroke-width", 1).attr("stroke-dasharray", "2,2");
    const targetDot = svg.append("circle").attr("r", 7).attr("fill", "#10b981").attr("stroke", "#ffffff").attr("stroke-width", 2);

    function updateTarget(m, lSig) {
      const sigVal = Math.pow(10, lSig);
      const cx = xScale(m);
      const cy = yScale(sigVal);

      crossX.attr("x1", cx).attr("x2", cx).attr("y1", 0).attr("y2", height);
      crossY.attr("x1", 0).attr("x2", width).attr("y1", cy).attr("y2", cy);
      targetDot.attr("cx", cx).attr("cy", cy);

      valPt.textContent = `${m.toFixed(0)} GeV, 10^(${lSig.toFixed(1)}) cm²`;

      const lzVal = lzLimit(m);
      const fogVal = neutrinoFog(m);

      if (sigVal >= lzVal) {
        targetDot.attr("fill", "#ef4444");
        badgeStatus.className = "direct-det-status-badge excluded";
        badgeStatus.textContent = "❌ EXCLUDED: Ruled out by LUX-ZEPLIN (LZ 2024)";
      } else if (sigVal <= fogVal) {
        targetDot.attr("fill", "#f59e0b");
        badgeStatus.className = "direct-det-status-badge fog";
        badgeStatus.textContent = "⚡ SUBMERGED: Inside Neutrino Fog (Coherent Neutrino Scattering)";
      } else {
        targetDot.attr("fill", "#10b981");
        badgeStatus.className = "direct-det-status-badge discovery";
        badgeStatus.textContent = "✨ VIABLE DISCOVERY ZONE: Prime Target for Future Detectors";
      }
    }

    updateTarget(mDm, logSig);

    sliderMass.addEventListener("input", (e) => {
      mDm = parseFloat(e.target.value);
      lblMass.textContent = mDm.toFixed(0);
      updateTarget(mDm, logSig);
      model.set("m_dm", mDm);
      model.save_changes();
    });

    sliderSig.addEventListener("input", (e) => {
      logSig = parseFloat(e.target.value);
      lblSig.textContent = logSig.toFixed(1);
      updateTarget(mDm, logSig);
      model.set("log_eps", logSig);
      model.save_changes();
    });

    // Click/Drag on SVG to position target
    svg.append("rect")
      .attr("width", width).attr("height", height)
      .attr("fill", "transparent")
      .on("click mousemove", function (event) {
        if (event.buttons !== 1 && event.type !== "click") return;
        const [mx, my] = d3.pointer(event);
        const newM = xScale.invert(mx);
        const newSig = yScale.invert(my);
        mDm = Math.max(5, Math.min(500, newM));
        logSig = Math.max(-48.0, Math.min(-42.0, Math.log10(newSig)));

        sliderMass.value = mDm.toFixed(0);
        sliderSig.value = logSig.toFixed(1);
        lblMass.textContent = mDm.toFixed(0);
        lblSig.textContent = logSig.toFixed(1);

        updateTarget(mDm, logSig);
        model.set("m_dm", mDm);
        model.set("log_eps", logSig);
        model.save_changes();
      });
  }
};
