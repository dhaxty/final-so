"use strict";

const app = document.querySelector("#app");
const clave = "simulacro-so-v1";
const porId = Object.fromEntries(BANCO.map(p => [p.id, p]));
const minutosFinal = 50;
let intento = leerIntento();
let vista = "inicio";
let reloj;

function leerIntento() {
  try {
    const previa = JSON.parse(localStorage.getItem(clave));
    if (previa?.items?.length && previa.items.every(item => porId[item.id]) && previa.respuestas) return previa;
  } catch {
    // El simulacro funciona en memoria si el navegador restringe el almacenamiento.
  }
  return null;
}

function guardar() {
  try {
    localStorage.setItem(clave, JSON.stringify(intento));
  } catch {
    // Conserva el intento en memoria durante la sesión actual.
  }
}

function escapar(valor) {
  const entidades = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(valor).replace(/[&<>"']/g, caracter => entidades[caracter]);
}

function mezclar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function seleccionar(modo) {
  if (modo !== "final") return BANCO.filter(p => p.pc === modo);
  return Object.keys(bloques).flatMap(pc => {
    const preguntas = BANCO.filter(p => p.pc === pc);
    return [...mezclar(preguntas.filter(p => p.opciones)).slice(0, 4),
      ...mezclar(preguntas.filter(p => p.campos)).slice(0, 2)];
  });
}

function comenzar(modo, preguntas = seleccionar(modo)) {
  intento = {
    modo, indice: 0, respuestas: {}, revisadas: [],
    items: preguntas.map(p => ({ id: p.id, orden: p.opciones ? mezclar(p.opciones.map((_, i) => i)) : [] })),
    vence: modo === "final" ? Date.now() + minutosFinal * 60000 : null,
    terminado: false,
  };
  guardar();
  mostrarSesion();
}

function tituloModo() {
  if (intento.modo === "final") return "Simulacro final";
  if (intento.modo === "repaso") return "Repaso de preguntas pendientes";
  return bloques[intento.modo].titulo;
}

function ponerVista(nombre, html, enfocar) {
  clearInterval(reloj);
  vista = nombre;
  app.innerHTML = html;
  if (enfocar) {
    const destino = app.querySelector(enfocar);
    destino.tabIndex = -1;
    destino.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function mostrarInicio(enfocar = true) {
  ponerVista("inicio", `
    <section class="portada" aria-labelledby="titulo">
      <div class="introduccion">
        <span class="rotulo">Preparación para el final</span>
        <h1 id="titulo">Sistemas<br>Operativos</h1>
        <p>Pon a prueba lo que viste en las tres prácticas con teoría y casos de cálculo.</p>
        <div class="acciones">
          <button type="button" class="boton primario" data-accion="comenzar" data-modo="final">Iniciar simulacro</button>
        </div>
      </div>
      <div class="grafico">
        <div class="circuito" aria-hidden="true">
          <div class="ramales"><div class="ramal"><span class="terminal">PROCESOS</span></div><div class="ramal"><span class="terminal">E/S</span></div></div>
          <div class="chip">CPU</div>
          <div class="ramales derecha"><div class="ramal"><span class="terminal">RAM</span></div><div class="ramal"><span class="terminal">DISCO</span></div></div>
        </div>
        <p>18 preguntas · 50 minutos · Nota sobre 20</p>
      </div>
    </section>
    ${intento ? `<div class="reanudar"><span><strong>${tituloModo()}</strong> · ${intento.terminado ? "Último resultado" : "Intento en curso"}</span>
      <button class="boton" data-accion="continuar">${intento.terminado ? "Ver resultado" : "Continuar intento"}</button></div>` : ""}
    <section class="bloques" aria-labelledby="bloques">
      <h2 id="bloques">Practica por bloque</h2>
      <p>Resuelve a tu ritmo y consulta la explicación al corregir cada pregunta.</p>
      <div class="tarjetas">${Object.entries(bloques).map(([pc, bloque]) => `
        <article class="tarjeta">
          <div class="tarjeta-top"><span class="modulo">${pc}</span><span class="cantidad">${BANCO.filter(p => p.pc === pc).length} preguntas</span></div>
          <h3>${bloque.titulo}</h3><p>${bloque.detalle}</p>
          <button type="button" class="boton" data-accion="comenzar" data-modo="${pc}">Practicar ${pc}</button>
        </article>`).join("")}</div>
    </section>`, enfocar ? "#titulo" : null);
}

function componentes(p) {
  return [...(p.tabla?.campos?.flat() || []), ...p.campos];
}

function secuencia(valor) {
  return String(valor).toUpperCase().trim().split(/[\s,;→>\-]+/u).filter(Boolean)
    .map(token => /^\d+$/.test(token) ? String(Number(token)) : token);
}

function textoNormalizado(valor) {
  return String(valor).trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function segura(orden, filas) {
  if (orden.length !== filas.length || new Set(orden).size !== filas.length) return false;
  let libres = 3;
  for (const id of orden) {
    const fila = filas.find(f => f[0] === id);
    if (!fila || fila[2] - fila[1] > libres) return false;
    libres += fila[1];
  }
  return true;
}

function chmodSimbolico(valor) {
  const partes = valor.trim().replace(/^sudo\s+/, "").split(/\s+/);
  if (partes.length !== 3 || partes[0] !== "chmod" || partes[2] !== "file") return false;
  const permisos = { u: 7, g: 4, o: 4 };
  const bits = { r: 4, w: 2, x: 1 };
  for (const clausula of partes[1].split(",")) {
    const coincidencia = /^([ugoa]+)([+=-])([rwx]*)$/.exec(clausula);
    if (!coincidencia) return false;
    const [, clases, operacion, letras] = coincidencia;
    const mascara = [...letras].reduce((total, letra) => total | bits[letra], 0);
    for (const clase of clases.includes("a") ? "ugo" : clases) {
      if (operacion === "=") permisos[clase] = mascara;
      if (operacion === "+") permisos[clase] |= mascara;
      if (operacion === "-") permisos[clase] &= ~mascara;
    }
  }
  return permisos.u === 6 && permisos.g === 5 && permisos.o === 0;
}

function coincide(c, valor, p) {
  if (!valor?.trim()) return false;
  switch (c.tipo) {
    case "numero": {
      const normal = valor.trim().replace(",", ".");
      const tolerancia = Number.isInteger(c.valor) ? 0 : .00501;
      return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normal) && Math.abs(Number(normal) - c.valor) <= tolerancia;
    }
    case "hex": {
      const normal = valor.trim().replace(/^0x/i, "");
      return /^[0-9a-f]+$/i.test(normal) && parseInt(normal, 16) === parseInt(c.valor, 16);
    }
    case "secuencia": return secuencia(valor).join(",") === c.valor.join(",");
    case "segura": return segura(secuencia(valor), p.tabla.filas);
    case "ciclo": {
      const orden = secuencia(valor);
      return p.ciclos.some(ciclo => ciclo.some((_, i) => {
        const rotado = [...ciclo.slice(i), ...ciclo.slice(0, i)];
        return [...rotado, rotado[0]].join(",") === orden.join(",");
      }));
    }
    case "chmod": return chmodSimbolico(valor);
    case "comando": {
      const normal = valor.trim().replace(/^sudo\s+/, "").replace(/\s+/g, " ").replace(/\/$/, "");
      return normal === c.valor ||
        (c.valor.startsWith("useradd") && /^useradd --gid(?:=| )apache apache$/.test(normal)) ||
        (c.valor.startsWith("chown") && normal === "chown --recursive apache:apache /opt/apache") ||
        (c.valor.startsWith("chmod") && /^chmod (?:-R|--recursive) o(?:=|-[rwx]{3}) \/opt\/apache$/.test(normal) &&
          (!normal.includes("o-") || new Set(normal.match(/o-([rwx]+)/)[1]).size === 3));
    }
    default: return textoNormalizado(valor) === textoNormalizado(c.valor);
  }
}

function corregir(p, respuesta) {
  if (p.opciones) return { puntos: respuesta === 0 ? 1 : 0 };
  const campos = componentes(p);
  const aciertos = campos.map((c, i) => coincide(c, respuesta?.[i], p));
  return { puntos: aciertos.filter(Boolean).length / campos.length, aciertos };
}

function formato(numero) {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 }).format(numero);
}

function etiquetaValor(c) {
  if (Array.isArray(c.valor)) return c.valor.join(", ");
  if (c.tipo === "hex") return "0x" + c.valor.toUpperCase();
  return typeof c.valor === "number" ? formato(c.valor) : c.valor;
}

function solucion(p, respuesta) {
  const { puntos, aciertos } = corregir(p, respuesta);
  const estado = puntos === 1 ? "Correcta" : puntos ? "Parcialmente correcta" : tieneRespuesta(respuesta) ? "Por corregir" : "Sin responder";
  const desglose = p.opciones ?
    `<p>Tu respuesta: <strong>${escapar(p.opciones[respuesta] ?? "Sin responder")}</strong></p>
      <p>Respuesta correcta: <strong>${escapar(p.opciones[0])}</strong></p>` :
    `<ul>${componentes(p).map((c, i) => `<li><strong>${escapar(c.etiqueta)}</strong> ·
      <span class="${aciertos[i] ? "bien" : "mal"}">${escapar(respuesta?.[i]?.trim() || "Sin responder")}</span>
      ${aciertos[i] ? " ✓" : `<span> · Solución: ${escapar(etiquetaValor(c))}</span>`}</li>`).join("")}</ul>`;
  const diagrama = p.tramos ?
    `<div class="tramos" aria-label="Diagrama de planificación">${p.tramos.map(([nombre, inicio, fin]) =>
      `<div class="tramo" style="flex:${fin - inicio}">${nombre}<span>${inicio}–${fin}</span></div>`).join("")}</div>` :
    p.camino ? `<p class="recorrido">${p.camino.join(" → ")}</p>` : "";
  return `<div class="feedback"><strong class="${puntos === 1 ? "bien" : "mal"}">${estado}</strong>${desglose}
    ${diagrama}<p>${escapar(p.explicacion)}</p><p class="cantidad">Referencia: ${p.pc}, pregunta ${p.n}</p></div>`;
}

function campoHTML(c, i, respuesta, revisada, enTabla = false) {
  return `<label class="campo"><span ${enTabla ? 'class="solo-lector"' : ""}>${escapar(c.etiqueta)}</span>
    <input type="text" inputmode="${c.tipo === "numero" ? "decimal" : "text"}" autocomplete="off" spellcheck="false"
      maxlength="180" data-campo="${i}" value="${escapar(respuesta?.[i] ?? "")}" ${revisada ? "disabled" : ""}></label>`;
}

function mostrarTabla(p, camposPorFila) {
  if (!p.tabla) return "";
  const cabecera = camposPorFila ? p.tabla.cabecera : p.tabla.cabecera.slice(0, p.tabla.filas[0].length);
  return `<div class="tabla-area"><table><thead><tr>${cabecera.map(t =>
    `<th scope="col">${escapar(t)}</th>`).join("")}</tr></thead><tbody>${p.tabla.filas.map((fila, i) =>
    `<tr><th scope="row">${escapar(fila[0])}</th>${fila.slice(1).map(v => `<td>${escapar(v)}</td>`).join("")}
      ${camposPorFila ? camposPorFila(i) : ""}</tr>`
  ).join("")}</tbody></table></div>`;
}

function editor(p, item, respuesta, revisada) {
  if (p.opciones) {
    return `<fieldset class="opciones" ${revisada ? "disabled" : ""}><legend class="solo-lector">Alternativas</legend>
      ${item.orden.map(i => `<label class="opcion"><input type="radio" name="alternativa" value="${i}" ${respuesta === i ? "checked" : ""}>
      ${escapar(p.opciones[i])}</label>`).join("")}</fieldset>`;
  }
  let indice = 0;
  const tabla = mostrarTabla(p, i => (p.tabla.campos?.[i] ?? []).map(c =>
    `<td>${campoHTML(c, indice++, respuesta, revisada, true)}</td>`).join(""));
  return tabla + `<div class="campos">${p.campos.map(c => campoHTML(c, indice++, respuesta, revisada)).join("")}</div>`;
}

function tieneRespuesta(respuesta) {
  return typeof respuesta === "number" || Boolean(respuesta?.some(v => v?.trim()));
}

function actualizarMapa() {
  const hechos = intento.items.filter(item => tieneRespuesta(intento.respuestas[item.id])).length;
  app.querySelector("#avance").textContent = `${hechos} de ${intento.items.length} respondidas`;
  app.querySelector("progress").value = hechos;
  for (const boton of app.querySelectorAll("[data-indice]")) {
    const i = Number(boton.dataset.indice);
    const respondida = tieneRespuesta(intento.respuestas[intento.items[i].id]);
    boton.classList.toggle("hecho", respondida);
    boton.setAttribute("aria-label", `Pregunta ${i + 1}, ${respondida ? "respondida" : "sin responder"}`);
  }
  const revisar = app.querySelector('[data-accion="corregir"]');
  if (revisar) revisar.disabled = !tieneRespuesta(intento.respuestas[intento.items[intento.indice].id]);
}

function vencido() {
  return intento.vence && Date.now() >= intento.vence;
}

function actualizarReloj() {
  if (vencido()) {
    terminar(true);
    return;
  }
  const segundos = Math.ceil((intento.vence - Date.now()) / 1000);
  const relojDOM = app.querySelector(".reloj");
  relojDOM.textContent = [Math.floor(segundos / 60), segundos % 60].map(n => String(n).padStart(2, "0")).join(":");
  relojDOM.classList.toggle("urgente", segundos <= 300);
}

function mostrarSesion(enfocar = "#enunciado") {
  if (intento.terminado) return mostrarResultado();
  if (vencido()) return terminar(true);
  const { items, indice } = intento;
  const item = items[indice];
  const p = porId[item.id];
  const respuesta = intento.respuestas[p.id];
  const revisada = intento.revisadas.includes(p.id);
  const final = intento.modo === "final";
  ponerVista("sesion", `<section class="sesion">
    <div class="sesion-top"><div><span class="rotulo">${final ? "Modo examen" : "Modo práctica"}</span><h1>${tituloModo()}</h1></div>
    ${final ? '<span class="reloj" role="timer" aria-label="Tiempo restante"></span>' : '<span class="cantidad">Sin límite de tiempo</span>'}</div>
    <div class="sesion-grid">
      <article class="panel">
        <div class="metadatos"><span class="modulo">${p.pc}</span><strong>${escapar(p.tema)}</strong>
          <span>Pregunta ${indice + 1} de ${items.length}</span></div>
        <h2 class="enunciado" id="enunciado">${escapar(p.pregunta)}</h2>
        ${p.ayuda ? `<p class="ayuda">${escapar(p.ayuda)}</p>` : ""}
        ${editor(p, item, respuesta, revisada)}
        ${revisada ? solucion(p, respuesta) : ""}
        <div class="navegacion">
          <button class="boton" data-accion="anterior" ${indice === 0 ? "disabled" : ""}>Anterior</button>
          ${!final && !revisada ? '<button class="boton primario" data-accion="corregir">Corregir pregunta</button>' : ""}
          <button class="boton ${final || revisada ? "primario" : ""}" data-accion="${indice + 1 < items.length ? "siguiente" : "entregar"}">${indice + 1 < items.length ? "Siguiente" : (final ? "Entregar simulacro" : "Ver resultado")}</button>
        </div>
      </article>
      <aside class="panel panel-lateral" aria-label="Progreso y navegación">
        <strong id="avance"></strong>
        <progress max="${items.length}" value="0" aria-label="Preguntas respondidas"></progress>
        <nav class="mapa" aria-label="Ir a una pregunta">${items.map((_, i) =>
          `<button class="numero" data-accion="ir" data-indice="${i}" ${i === indice ? 'aria-current="step"' : ""}>${i + 1}</button>`).join("")}</nav>
        <button class="boton" data-accion="entregar">${final ? "Entregar simulacro" : "Terminar práctica"}</button>
        <button class="boton" data-accion="inicio">Volver al inicio</button>
      </aside>
    </div></section>`, enfocar);
  actualizarMapa();
  if (final) {
    actualizarReloj();
    if (vista === "sesion") reloj = setInterval(actualizarReloj, 250);
  }
}

function terminar(porTiempo = false) {
  intento.terminado = true;
  intento.porTiempo = porTiempo;
  document.querySelector("dialog")?.remove();
  guardar();
  mostrarResultado();
}

function mostrarResultado(soloPendientes = false) {
  const filas = intento.items.map(({ id }) => {
    const pregunta = porId[id];
    const respuesta = intento.respuestas[id];
    return { pregunta, respuesta, puntos: corregir(pregunta, respuesta).puntos };
  });
  const pendientes = filas.filter(f => f.puntos < 1);
  const total = filas.reduce((suma, f) => suma + f.puntos, 0);
  const bloquesUsados = Object.keys(bloques).filter(pc => filas.some(f => f.pregunta.pc === pc));
  ponerVista("resultado", `<section class="resultado">
    <span class="rotulo">${tituloModo()}</span><h1 id="resultado">Resultado del intento</h1>
    ${intento.porTiempo ? '<p class="ayuda">Se agotó el tiempo. El intento se corrigió con las respuestas guardadas.</p>' : ""}
    <div class="resumen">
      <div class="panel"><strong>Nota de práctica</strong><p class="nota">${formato(total / filas.length * 20)} / 20</p>
        <p>${filas.length - pendientes.length} de ${filas.length} preguntas completamente correctas</p></div>
      <div class="panel desglose">${bloquesUsados.map(pc => {
        const grupo = filas.filter(f => f.pregunta.pc === pc);
        return `<p><span><strong>${pc}</strong> · ${bloques[pc].titulo}</span><strong>${formato(grupo.reduce((s, f) => s + f.puntos, 0))} / ${grupo.length}</strong></p>`;
      }).join("")}</div>
    </div>
    <div class="acciones">${pendientes.length ? '<button class="boton primario" data-accion="repasar">Reintentar pendientes</button>' : ""}
      <button class="boton ${pendientes.length ? "" : "primario"}" data-accion="inicio">Volver al inicio</button></div>
    <section class="revision" aria-labelledby="revision">
      <h2 id="revision">Revisión de respuestas</h2>
      ${pendientes.length ? `<div class="acciones"><label><input type="checkbox" id="solo-pendientes" ${soloPendientes ? "checked" : ""}> Mostrar solo pendientes o incompletas</label></div>` : ""}
      ${filas.map(({ pregunta, respuesta, puntos }, i) => (soloPendientes && puntos === 1) ? "" : `<details>
        <summary>${i + 1}. ${pregunta.pc} · ${escapar(pregunta.tema)} <span class="${puntos === 1 ? "bien" : "mal"}">(${formato(puntos)}/1)</span></summary>
        <div><p>${escapar(pregunta.pregunta)}</p>${mostrarTabla(pregunta)}${solucion(pregunta, respuesta)}</div></details>`).join("")}
    </section></section>`, soloPendientes ? "#solo-pendientes" : "#resultado");
}

function confirmar(titulo, mensaje, aceptar, accion) {
  const dialogo = document.createElement("dialog");
  dialogo.setAttribute("aria-labelledby", "dialogo-titulo");
  dialogo.innerHTML = `<form method="dialog"><h2 id="dialogo-titulo">${titulo}</h2><p>${mensaje}</p>
    <div class="acciones"><button class="boton" value="cancelar" autofocus>Cancelar</button>
    <button class="boton primario" value="aceptar">${aceptar}</button></div></form>`;
  dialogo.addEventListener("close", () => {
    dialogo.remove();
    if (dialogo.returnValue === "aceptar") accion();
  }, { once: true });
  document.body.append(dialogo);
  dialogo.showModal();
}

app.addEventListener("input", evento => {
  const input = evento.target;
  if (vista !== "sesion" || !input.matches("input")) return;
  if (vencido()) return terminar(true);
  const { id } = intento.items[intento.indice];
  if (input.type === "radio") intento.respuestas[id] = Number(input.value);
  else {
    intento.respuestas[id] ??= [];
    intento.respuestas[id][Number(input.dataset.campo)] = input.value;
  }
  guardar();
  actualizarMapa();
});

app.addEventListener("change", evento => {
  if (evento.target.id !== "solo-pendientes") return;
  const filtrado = evento.target.checked;
  mostrarResultado(filtrado);
  app.querySelector("#solo-pendientes")?.focus();
});

app.addEventListener("click", evento => {
  const boton = evento.target.closest("[data-accion]");
  if (!boton) return;
  if (vista === "sesion" && vencido()) return terminar(true);
  switch (boton.dataset.accion) {
    case "inicio": mostrarInicio(); break;
    case "continuar": mostrarSesion(); break;
    case "comenzar": {
      const modo = boton.dataset.modo;
      if (intento && !intento.terminado && !vencido()) {
        confirmar("¿Empezar otro intento?", "El nuevo intento reemplazará el avance guardado.", "Empezar", () => comenzar(modo));
      } else comenzar(modo);
      break;
    }
    case "anterior":
    case "siguiente":
    case "ir":
      intento.indice = boton.dataset.indice === undefined ?
        intento.indice + (boton.dataset.accion === "anterior" ? -1 : 1) : Number(boton.dataset.indice);
      guardar();
      mostrarSesion();
      break;
    case "corregir":
      intento.revisadas.push(intento.items[intento.indice].id);
      guardar();
      mostrarSesion(".feedback");
      app.querySelector(".feedback").scrollIntoView({ block: "nearest" });
      break;
    case "entregar": {
      const sinResponder = intento.items.filter(({ id }) => !tieneRespuesta(intento.respuestas[id])).length;
      const mensaje = sinResponder ? `Preguntas sin responder: ${sinResponder}. Al entregar verás la nota y las soluciones.` :
        "Al entregar verás la nota y las soluciones.";
      confirmar("¿Entregar este intento?", mensaje, "Entregar", () => terminar(Boolean(vencido())));
      break;
    }
    case "repasar": {
      const pendientes = intento.items.map(({ id }) => porId[id])
        .filter(p => corregir(p, intento.respuestas[p.id]).puntos < 1);
      comenzar("repaso", pendientes);
      break;
    }
  }
});

document.querySelector("#inicio").addEventListener("click", () => mostrarInicio());
mostrarInicio(false);
