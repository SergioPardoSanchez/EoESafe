// ===================================================
// UTILIDADES
// ===================================================
function quitarAcentos(str) {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resaltarTexto(texto, palabrasRaw) {
  const escapado = escapeHtml(texto);
  const validas = palabrasRaw.filter((p) => p.length >= 2).map(escapeRegex);
  if (!validas.length) return escapado;
  const regex = new RegExp(`(${validas.join("|")})`, "gi");
  return escapado.replace(regex, '<mark class="resaltado">$1</mark>');
}

// ===================================================
// ESTADO
// ===================================================
const state = {
  screen: "search",
  tab: "permitidos",
  hasSearched: false,
  query: "",
  permitidos: [],
  prohibidos: [],
};

// ===================================================
// NAVEGACIÓN ENTRE PANTALLAS
// ===================================================
function switchScreen(screen, fromHistory = false) {
  if (state.screen === screen && !fromHistory) return;
  state.screen = screen;

  document.querySelectorAll(".screen").forEach((s) => {
    s.classList.toggle("active", s.dataset.screen === screen);
  });
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.screen === screen);
  });

  // pushState puede fallar en file:// — NO debe romper la navegación visual
  if (!fromHistory) {
    try {
      history.pushState({ screen }, "", `#${screen}`);
    } catch (err) {
      try {
        window.location.hash = screen;
      } catch (_) {
        /* nada más que hacer */
      }
    }
  }

  const activeScreen = document.querySelector(
    `.screen[data-screen="${screen}"]`,
  );
  if (activeScreen) activeScreen.scrollTop = 0;
}

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.tab === tab);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `panel-${tab}`);
  });
}

// ===================================================
// VEREDICTO
// ===================================================
function renderVeredicto(permitidos, prohibidos) {
  const el = document.getElementById("veredicto");
  if (!el) return;

  if (!state.hasSearched) {
    el.className = "veredicto veredicto-neutro";
    el.innerHTML = `
      <div class="veredicto-icon"><i class="fas fa-search"></i></div>
      <div class="veredicto-body">
        <div class="veredicto-title">Esperando búsqueda</div>
        <div class="veredicto-sub">Escribe ingredientes y pulsa «Comprobar»</div>
      </div>`;
    return;
  }

  const total = permitidos.length + prohibidos.length;

  if (total === 0) {
    el.className = "veredicto veredicto-neutro";
    el.innerHTML = `
      <div class="veredicto-icon"><i class="fas fa-question-circle"></i></div>
      <div class="veredicto-body">
        <div class="veredicto-title">Sin coincidencias</div>
        <div class="veredicto-sub">No hay ingredientes que coincidan con «${escapeHtml(
          state.query,
        )}»</div>
      </div>`;
    return;
  }

  if (prohibidos.length === 0) {
    el.className = "veredicto veredicto-ok";
    el.innerHTML = `
      <div class="veredicto-icon"><i class="fas fa-check-circle"></i></div>
      <div class="veredicto-body">
        <div class="veredicto-title">Todo permitido</div>
        <div class="veredicto-sub">${permitidos.length} ingrediente${
          permitidos.length !== 1 ? "s" : ""
        } apto${permitidos.length !== 1 ? "s" : ""} para tu dieta</div>
      </div>`;
    return;
  }

  if (permitidos.length === 0) {
    const primero = prohibidos[0];
    const extra =
      prohibidos.length > 1 ? ` y ${prohibidos.length - 1} más` : "";
    el.className = "veredicto veredicto-peligro";
    el.innerHTML = `
      <div class="veredicto-icon"><i class="fas fa-ban"></i></div>
      <div class="veredicto-body">
        <div class="veredicto-title">No lo comas</div>
        <div class="veredicto-sub">Contiene ${escapeHtml(primero)}${extra}</div>
      </div>`;
    return;
  }

  // Mezcla
  const primero = prohibidos[0];
  const extra = prohibidos.length > 1 ? ` y ${prohibidos.length - 1} más` : "";
  el.className = "veredicto veredicto-mixto";
  el.innerHTML = `
    <div class="veredicto-icon"><i class="fas fa-exclamation-triangle"></i></div>
    <div class="veredicto-body">
      <div class="veredicto-title">Mezcla: revisa</div>
      <div class="veredicto-sub">${permitidos.length} permitido${
        permitidos.length !== 1 ? "s" : ""
      } · ${prohibidos.length} prohibido${
        prohibidos.length !== 1 ? "s" : ""
      } — destaca ${escapeHtml(primero)}${extra}</div>
    </div>`;
}

// ===================================================
// LISTAS
// ===================================================
function renderList(elementId, items, palabrasRaw, tipo) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.innerHTML = "";

  if (!state.hasSearched) {
    el.innerHTML = `<li class="vacio"><i class="fas fa-search"></i> Esperando búsqueda</li>`;
    return;
  }

  const total = state.permitidos.length + state.prohibidos.length;

  if (items.length === 0) {
    let msg;
    if (total === 0) {
      msg = "Sin coincidencias";
    } else if (tipo === "permitido") {
      msg = "Sin permitidos en esta búsqueda";
    } else {
      msg = "Ningún ingrediente prohibido";
    }
    el.innerHTML = `<li class="vacio"><i class="fas fa-inbox"></i> ${msg}</li>`;
    return;
  }

  // Icono distinto por forma: ✓ vs ⛔ (redundancia para daltonismo)
  const iconClass = tipo === "permitido" ? "fa-check" : "fa-ban";

  items.forEach((item, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="item-icon" aria-hidden="true"><i class="fas ${iconClass}"></i></span>
      <span class="item-text">${resaltarTexto(item, palabrasRaw)}</span>
    `;
    li.style.animationDelay = `${Math.min(idx * 25, 400)}ms`;
    el.appendChild(li);
  });
}

function updateBadge(id, count) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = count;
  el.classList.toggle("badge-vacio", count === 0);
}

// ===================================================
// BÚSQUEDA PRINCIPAL
// ===================================================
function buscarIngrediente(event) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }

  try {
    // Comprobación defensiva: data.js debe estar cargado
    if (
      typeof ingredientesPermitidos === "undefined" ||
      typeof ingredientesProhibidos === "undefined"
    ) {
      console.error(
        "[EoE Safe] data.js no se ha cargado. Revisa la ruta en <script src='js/data.js'>.",
      );
      return;
    }

    const ta = document.getElementById("busqueda");
    if (!ta) return;

    const textoRaw = ta.value.trim();
    if (!textoRaw) {
      ta.focus();
      return;
    }

    const texto = textoRaw.toLowerCase();
    const palabras = quitarAcentos(texto)
      .split(/[\s,]+/)
      .filter((p) => p.length > 0);
    const palabrasRaw = textoRaw.split(/[\s,]+/).filter((p) => p.length > 0);

    const encontradosPermitidos = new Set();
    const encontradosProhibidos = new Set();

    palabras.forEach((palabra) => {
      ingredientesPermitidos.forEach((ing) => {
        if (quitarAcentos(ing.toLowerCase()).includes(palabra)) {
          encontradosPermitidos.add(ing);
        }
      });
      ingredientesProhibidos.forEach((ing) => {
        if (quitarAcentos(ing.toLowerCase()).includes(palabra)) {
          encontradosProhibidos.add(ing);
        }
      });
    });

    state.query = textoRaw;
    state.permitidos = Array.from(encontradosPermitidos);
    state.prohibidos = Array.from(encontradosProhibidos);
    state.hasSearched = true;

    const qLabel = document.getElementById("queryLabel");
    if (qLabel) qLabel.textContent = `«${textoRaw}»`;

    renderVeredicto(state.permitidos, state.prohibidos);
    renderList("listaPermitidos", state.permitidos, palabrasRaw, "permitido");
    renderList("listaProhibidos", state.prohibidos, palabrasRaw, "prohibido");
    updateBadge("badgePermitidos", state.permitidos.length);
    updateBadge("badgeProhibidos", state.prohibidos.length);

    // Auto-seleccionar la pestaña más relevante
    if (state.prohibidos.length > 0) {
      switchTab("prohibidos");
    } else {
      switchTab("permitidos");
    }

    switchScreen("results");
  } catch (err) {
    console.error("[EoE Safe] Error en búsqueda:", err);
    // Mostrar el error en la UI para que no sea invisible
    const el = document.getElementById("veredicto");
    if (el) {
      el.className = "veredicto veredicto-peligro";
      el.innerHTML = `
        <div class="veredicto-icon"><i class="fas fa-bug"></i></div>
        <div class="veredicto-body">
          <div class="veredicto-title">Error interno</div>
          <div class="veredicto-sub">${escapeHtml(err.message || String(err))}</div>
        </div>`;
    }
    switchScreen("results");
  }
}

// ===================================================
// AUTO-RESIZE TEXTAREA
// ===================================================
function autoResizeTextarea() {
  const ta = document.getElementById("busqueda");
  const clearBtn = document.getElementById("btnLimpiar");
  if (!ta) return;

  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight, 120) + "px";

  if (clearBtn) {
    clearBtn.classList.toggle("visible", ta.value.length > 0);
  }
}

// ===================================================
// INICIALIZACIÓN
// ===================================================
document.addEventListener("DOMContentLoaded", () => {
  console.log("[EoE Safe] Inicializando…");

  // Comprobación defensiva al arrancar
  if (
    typeof ingredientesPermitidos === "undefined" ||
    typeof ingredientesProhibidos === "undefined"
  ) {
    console.error("[EoE Safe] data.js NO se ha cargado. La búsqueda fallará.");
  }

  // Estados iniciales
  renderVeredicto([], []);
  renderList("listaPermitidos", [], [], "permitido");
  renderList("listaProhibidos", [], [], "prohibido");
  updateBadge("badgePermitidos", 0);
  updateBadge("badgeProhibidos", 0);

  // Pantalla inicial desde hash (deep linking)
  const hash = window.location.hash.slice(1);
  const initial = ["search", "results", "info"].includes(hash)
    ? hash
    : "search";
  state.screen = initial;
  document.querySelectorAll(".screen").forEach((s) => {
    s.classList.toggle("active", s.dataset.screen === initial);
  });
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.screen === initial);
  });

  // Botón atrás/adelante del navegador
  window.addEventListener("popstate", (e) => {
    const screen =
      (e.state && e.state.screen) || window.location.hash.slice(1) || "search";
    if (["search", "results", "info"].includes(screen)) {
      switchScreen(screen, true);
    }
  });

  const ta = document.getElementById("busqueda");

  // Eventos del textarea
  if (ta) {
    ta.addEventListener("input", autoResizeTextarea);
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        buscarIngrediente(e);
      }
      if (e.key === "Escape") {
        ta.value = "";
        autoResizeTextarea();
        ta.focus();
      }
    });
  }

  // Botón Comprobar
  const btnBuscar = document.getElementById("btnBuscar");
  if (btnBuscar) {
    btnBuscar.addEventListener("click", buscarIngrediente);
  } else {
    console.error("[EoE Safe] No se encontró el botón #btnBuscar.");
  }

  // Botón limpiar (X dentro del input)
  const btnLimpiar = document.getElementById("btnLimpiar");
  if (btnLimpiar && ta) {
    btnLimpiar.addEventListener("click", () => {
      ta.value = "";
      autoResizeTextarea();
      ta.focus();
    });
  }

  // Botón "nueva búsqueda" (lupa en cabecera de resultados)
  const btnNewSearch = document.getElementById("btnNewSearch");
  if (btnNewSearch) {
    btnNewSearch.addEventListener("click", () => {
      switchScreen("search");
      if (ta) ta.focus();
    });
  }

  // Chips de búsqueda rápida
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (!ta) return;
      ta.value = chip.dataset.query;
      autoResizeTextarea();
      buscarIngrediente(null);
    });
  });

  // Bottom nav
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchScreen(btn.dataset.screen);
    });
  });

  // Tabs internos de resultados
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      switchTab(tab.dataset.tab);
    });
  });

  console.log("[EoE Safe] Listo.");
});
