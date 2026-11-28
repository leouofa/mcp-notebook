import * as d3 from "https://esm.sh/d3@7";

export default {
  render({ model, el }) {
    el.innerHTML = "";

    const container = document.createElement("div");
    container.className = "portal-widget-container";
    el.appendChild(container);

    let logMa = model.get("log_ma") ?? 0.0; // log10(m_A' [GeV]), -2 to 1
    let logEps = model.get("log_eps") ?? -5.0; // log10(epsilon), -9 to -2

    // Helper: calculate SI cross-section from portal parameters
    // sigma_SI ~ 1e-40 * (eps / 1e-3)^2 * (1 GeV / m_A')^4 [cm^2]
    function calcSigmaSI(lMa, lEps) {
      const mA = Math.pow(10, lMa);
      const eps = Math.pow(10, lEps);
      const sig = 1e-40 * Math.pow(eps / 1e-3, 2) * Math.pow(1.0 / mA, 4);
      return Math.max(1e-50, Math.min(1e-38, sig));
    }

    // Top Controls
    const controls = document.createElement("div");
    controls.className = "portal-controls";
    controls.innerHTML = `
      <div class="portal-slider-group">
        <label for="portal-ma-slider">Mediator Mass m_A' (log₁₀): <strong id="lbl-portal-ma">${Math.pow(10, logMa).toFixed(2)}</strong> GeV</label>
        <input type="range" class="portal-slider" id="portal-ma-slider" min="-2.0" max="1.0" step="0.1" value="${logMa}">
      </div>
      <div class="portal-slider-group">
        <label for="portal-eps-slider">Kinetic Mixing log₁₀(ε): <strong id="lbl-portal-eps">${logEps.toFixed(1)}</strong></label>
        <input type="range" class="portal-slider" id="portal-eps-slider" min="-9.0" max="-2.0" step="0.2" value="${logEps}">
      </div>
      <div class="portal-stats-card">
        <div class="portal-stat-badge">Effective σ_SI: <strong id="val-portal-sig">—</strong> cm²</div>
        <div id="badge-portal-status" class="portal-status-badge"></div>
      </div>
    `;
    container.appendChild(controls);

    const sliderMa = controls.querySelector("#portal-ma-slider");
    const sliderEps = controls.querySelector("#portal-eps-slider");
    const lblMa = controls.querySelector("#lbl-portal-ma");
    const lblEps = controls.querySelector("#lbl-portal-eps");
    const valSig = controls.querySelector("#val-portal-sig");
    const badgeStatus = controls.querySelector("#badge-portal-status");

    // Dual Panel Container
    const panelsRow = document.createElement("div");
    panelsRow.className = "portal-panels-row";
    panelsRow.innerHTML = `
      <div class="portal-panel" id="panel-direct-det">
        <div class="portal-panel-title">Direct Detection Reach (σ_SI vs WIMP Mass)</div>
      </div>
      <div class="portal-panel" id="panel-portal-space">
        <div class="portal-panel-title">Vector Portal Parameter Space (ε vs m_A')</div>
      </div>
    `;
    container.appendChild(panelsRow);

    const margin = { top: 20, right: 25, bottom: 35, left: 55 };
    const width = 340 - margin.left - margin.right;
    const height = 240 - margin.top - margin.bottom;

    // SVG 1: Direct Detection (m_WIMP vs sigma_SI)
    const svg1 = d3.select(panelsRow.querySelector("#panel-direct-det"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "portal-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // SVG 2: Portal Parameter Space (m_A' vs eps)
    const svg2 = d3.select(panelsRow.querySelector("#panel-portal-space"))
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("class", "portal-svg")
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales 1
    const x1 = d3.scaleLog().domain([5, 1000]).range([0, width]);
    const y1 = d3.scaleLog().domain([1e-49, 1e-40]).range([height, 0]);

    // Scales 2
    const x2 = d3.scaleLog().domain([0.01, 10]).range([0, width]);
    const y2 = d3.scaleLog().domain([1e-9, 1e-2]).range([height, 0]);

    // Gridlines 1
    svg1.append("g").attr("class", "grid").call(d3.axisLeft(y1).tickSize(-width).ticks(5).tickFormat(""));
    svg1.append("g").attr("class", "grid").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x1).tickSize(-height).ticks(4).tickFormat(""));
    svg1.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x1).ticks(4, "~s"));
    svg1.append("g").call(d3.axisLeft(y1).ticks(5, "~e"));

    // Gridlines 2
    svg2.append("g").attr("class", "grid").call(d3.axisLeft(y2).tickSize(-width).ticks(5).tickFormat(""));
    svg2.append("g").attr("class", "grid").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x2).tickSize(-height).ticks(4).tickFormat(""));
    svg2.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x2).ticks(4, "~s"));
    svg2.append("g").call(d3.axisLeft(y2).ticks(5, "~e"));

    // Labels
    svg1.append("text").attr("x", width / 2).attr("y", height + 30).attr("text-anchor", "middle").attr("font-size", "10px").attr("fill", "#6b7280").text("WIMP Mass m_χ [GeV]");
    svg1.append("text").attr("transform", "rotate(-90)").attr("x", -height / 2).attr("y", -42).attr("text-anchor", "middle").attr("font-size", "10px").attr("fill", "#6b7280").text("σ_SI [cm²]");

    svg2.append("text").attr("x", width / 2).attr("y", height + 30).attr("text-anchor", "middle").attr("font-size", "10px").attr("fill", "#6b7280").text("Dark Photon m_A' [GeV]");
    svg2.append("text").attr("transform", "rotate(-90)").attr("x", -height / 2).attr("y", -42).attr("text-anchor", "middle").attr("font-size", "10px").attr("fill", "#6b7280").text("Kinetic Mixing ε");

    // Static exclusion bounds on Plot 1 (LZ limit)
    const mWimpGrid = [5, 10, 20, 35, 60, 100, 200, 500, 1000];
    const lzLine = mWimpGrid.map(m => {
      const mu = m * 0.938 / (m + 0.938);
      const val = 6.5e-48 * Math.pow(mu / 0.916, -2) * (m / 35.0) * Math.exp(5.0 / Math.pow(m, 0.75));
      return { m, val };
    });
    svg1.append("path")
      .datum(lzLine)
      .attr("fill", "none").attr("stroke", "#dc2626").attr("stroke-width", 2)
      .attr("d", d3.line().x(d => x1(d.m)).y(d => y1(d.val)));

    svg1.append("text").attr("x", x1(35)).attr("y", y1(6.5e-48) - 5).attr("font-size", "9px").attr("fill", "#dc2626").attr("font-weight", "600").text("LZ 2024");

    // Dynamic marker on Plot 1 (at m_WIMP = 100 GeV)
    const targetPt1 = svg1.append("circle").attr("r", 6).attr("fill", "#0284c7").attr("stroke", "#ffffff").attr("stroke-width", 2);
    const lineTarget1 = svg1.append("line").attr("stroke", "#0284c7").attr("stroke-width", 1.5).attr("stroke-dasharray", "3,2");

    // Dynamic marker on Plot 2 (m_A', eps)
    const targetPt2 = svg2.append("circle").attr("r", 6).attr("fill", "#0284c7").attr("stroke", "#ffffff").attr("stroke-width", 2);
    const crossX2 = svg2.append("line").attr("stroke", "#0284c7").attr("stroke-width", 1).attr("stroke-dasharray", "2,2");
    const crossY2 = svg2.append("line").attr("stroke", "#0284c7").attr("stroke-width", 1).attr("stroke-dasharray", "2,2");

    function updateVisuals(lMa, lEps) {
      const mA = Math.pow(10, lMa);
      const eps = Math.pow(10, lEps);
      const sigVal = calcSigmaSI(lMa, lEps);

      valSig.textContent = sigVal.toExponential(2);

      // Plot 1 marker (at m = 100 GeV)
      targetPt1.attr("cx", x1(100)).attr("cy", y1(sigVal));
      lineTarget1.attr("x1", 0).attr("x2", width).attr("y1", y1(sigVal)).attr("y2", y1(sigVal));

      // Plot 2 marker
      targetPt2.attr("cx", x2(mA)).attr("cy", y2(eps));
      crossX2.attr("x1", x2(mA)).attr("x2", x2(mA)).attr("y1", 0).attr("y2", height);
      crossY2.attr("x1", 0).attr("x2", width).attr("y1", y2(eps)).attr("y2", y2(eps));

      // Exclusion check against LZ at 100 GeV (~1.5e-47 cm^2)
      const lz100 = 1.5e-47;
      if (sigVal > lz100) {
        targetPt1.attr("fill", "#ef4444");
        targetPt2.attr("fill", "#ef4444");
        badgeStatus.className = "portal-status-badge excluded";
        badgeStatus.textContent = "❌ EXCLUDED: Exceeds LUX-ZEPLIN Direct Detection Limit";
      } else {
        targetPt1.attr("fill", "#10b981");
        targetPt2.attr("fill", "#10b981");
        badgeStatus.className = "portal-status-badge allowed";
        badgeStatus.textContent = "✓ UNCONSTRAINED PORTAL: Viable Dark Sector Parameter Space";
      }
    }

    updateVisuals(logMa, logEps);

    sliderMa.addEventListener("input", (e) => {
      logMa = parseFloat(e.target.value);
      lblMa.textContent = Math.pow(10, logMa).toFixed(2);
      updateVisuals(logMa, logEps);
      model.set("log_ma", logMa);
      model.save_changes();
    });

    sliderEps.addEventListener("input", (e) => {
      logEps = parseFloat(e.target.value);
      lblEps.textContent = logEps.toFixed(1);
      updateVisuals(logMa, logEps);
      model.set("log_eps", logEps);
      model.save_changes();
    });
  }
};
