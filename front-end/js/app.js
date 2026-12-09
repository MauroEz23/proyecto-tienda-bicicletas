// URL base de la API Flask. Si cambia el puerto o servidor, modificar esta constante.
const API_URL = "http://127.0.0.1:5000/api/v1";
let TOKEN = "";

const $ = (id) => document.getElementById(id);
let bicicletas = [];
let marcas = [];

// Generar token dinamico
async function generarToken() {
  const respuesta = await fetch(`${API_URL}/token`, {
    method: "POST"
  });

  if (!respuesta.ok) {
    throw new Error("No se pudo generar el token");
  }

  const datos = await respuesta.json();
  TOKEN = `Bearer ${datos.token}`;
}

async function api(endpoint, options = {}) {
  const respuesta = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": TOKEN,
      ...(options.headers || {})
    }
  });
  const texto = await respuesta.text();
  let datos = {};
  try { datos = texto ? JSON.parse(texto) : {}; } catch (_) { datos = { error: texto }; }
  if (!respuesta.ok) {
    throw new Error(datos.error || `Error ${respuesta.status} al comunicarse con la API`);
  }
  return datos;
}

function mostrarMensaje(texto, error = false) {
  const caja = $("mensaje");
  caja.textContent = texto;
  caja.className = `message show${error ? " error" : ""}`;
  clearTimeout(mostrarMensaje.temporizador);
  mostrarMensaje.temporizador = setTimeout(() => caja.className = "message", 3500);
}

function escapar(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caracter]);
}

function formatoDinero(valor) {
  return new Intl.NumberFormat("es-CR", { style: "currency", currency: "USD" }).format(Number(valor || 0));
}

async function comprobarApi() {
  const estado = $("apiStatus");
  try {
    const respuesta = await fetch("http://127.0.0.1:5000/");
    if (!respuesta.ok) throw new Error("API no disponible");
    estado.className = "api-status online";
    estado.innerHTML = "<i></i> API conectada";
  } catch (_) {
    estado.className = "api-status offline";
    estado.innerHTML = "<i></i> API desconectada";
  }
}

async function cargarMarcas() {
  marcas = await api("/marcas");
  $("totalMarcas").textContent = marcas.length;
  $("marca").innerHTML = '<option value="">Seleccione una marca</option>' +
    marcas.map(m => `<option value="${escapar(m.id)}">${escapar(m.nombre)}</option>`).join("");
}

function nombreMarca(id) {
  const marca = marcas.find(m => String(m.id) === String(id));
  return marca ? marca.nombre : "Sin marca";
}

async function cargarBicicletas() {
  bicicletas = await api("/bicicletas");
  $("totalBicis").textContent = bicicletas.length;
  $("totalStock").textContent = bicicletas.reduce((total, bici) => total + Number(bici.stock || 0), 0);
  const tabla = $("tablaBicicletas");
  if (!bicicletas.length) {
    tabla.innerHTML = '<tr><td colspan="6" class="empty">No hay bicicletas registradas.</td></tr>';
    return;
  }
  tabla.innerHTML = bicicletas.map(b => `
    <tr>
      <td><strong>${escapar(b.modelo)}</strong></td>
      <td>${escapar(nombreMarca(b.idMarca))}</td>
      <td>${escapar(b.tipo)}</td>
      <td>${formatoDinero(b.precio)}</td>
      <td>${Number(b.stock || 0)}</td>
      <td><div class="action-group">
        <button class="btn btn-small edit" data-editar="${escapar(b.id)}">Editar</button>
        <button class="btn btn-small delete" data-eliminar="${escapar(b.id)}">Eliminar</button>
      </div></td>
    </tr>`).join("");
}

async function cargarReportes() {
  const [reporteMarcas, reporteStock, reporteTop] = await Promise.all([
    api("/reportes/marcas-con-ventas"),
    api("/reportes/bicicletas-vendidas"),
    api("/reportes/top-5-marcas")
  ]);

  $("reporteMarcas").innerHTML = reporteMarcas.length
    ? reporteMarcas.map(r => `<tr><td>${escapar(r.marca)}</td></tr>`).join("")
    : '<tr><td class="empty">No hay marcas con ventas.</td></tr>';

  $("reporteStock").innerHTML = reporteStock.length
    ? reporteStock.map(r => `<tr><td>${escapar(r.modelo)}</td><td>${escapar(r.tipo)}</td><td>${Number(r.totalVendido || 0)}</td><td>${Number(r.stock || 0)}</td></tr>`).join("")
    : '<tr><td colspan="4" class="empty">No hay bicicletas vendidas.</td></tr>';

  $("reporteTop").innerHTML = reporteTop.length
    ? reporteTop.map(r => `<tr><td>${escapar(r.marca)}</td><td>${Number(r.totalVendidas || 0)}</td><td>${formatoDinero(r.totalDinero)}</td></tr>`).join("")
    : '<tr><td colspan="3" class="empty">No hay datos de ventas.</td></tr>';
}

async function cargarTodo() {
  try {
    await comprobarApi();
    await cargarMarcas();
    await cargarBicicletas();
    await cargarReportes();
  } catch (error) {
    mostrarMensaje(error.message, true);
    $("tablaBicicletas").innerHTML = `<tr><td colspan="6" class="empty">${escapar(error.message)}</td></tr>`;
  }
}

function abrirFormulario(bici = null) {
  $("formPanel").hidden = false;
  $("formTitulo").textContent = bici ? "Modificar bicicleta" : "Agregar bicicleta";
  $("bikeId").value = bici?.id || "";
  $("modelo").value = bici?.modelo || "";
  $("marca").value = bici?.idMarca || "";
  $("tipo").value = bici?.tipo || "";
  $("precio").value = bici?.precio ?? "";
  $("stock").value = bici?.stock ?? "";
  $("color").value = bici?.especificaciones?.color || "";
  $("talla").value = bici?.especificaciones?.talla || "";
  $("peso").value = bici?.especificaciones?.peso || "";
  $("formPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function cerrarFormulario() {
  $("formPanel").hidden = true;
  $("formBicicleta").reset();
  $("bikeId").value = "";
}

$("btnNueva").addEventListener("click", () => abrirFormulario());
$("btnCancelar").addEventListener("click", cerrarFormulario);
$("btnCancelar2").addEventListener("click", cerrarFormulario);
$("btnActualizar").addEventListener("click", cargarTodo);

$("tablaBicicletas").addEventListener("click", async (evento) => {
  const botonEditar = evento.target.closest("[data-editar]");
  const botonEliminar = evento.target.closest("[data-eliminar]");
  if (botonEditar) {
    const bici = bicicletas.find(b => b.id === botonEditar.dataset.editar);
    if (bici) abrirFormulario(bici);
  }
  if (botonEliminar) {
    const id = botonEliminar.dataset.eliminar;
    const bici = bicicletas.find(b => b.id === id);
    if (!confirm(`¿Desea eliminar la bicicleta ${bici?.modelo || ""}?`)) return;
    try {
      await api(`/bicicletas/${id}`, { method: "DELETE" });
      mostrarMensaje("Bicicleta eliminada correctamente.");
      await cargarTodo();
    } catch (error) {
      mostrarMensaje(error.message, true);
    }
  }
});

$("formBicicleta").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = $("bikeId").value;
  const datos = {
    modelo: $("modelo").value.trim(),
    idMarca: $("marca").value,
    tipo: $("tipo").value,
    precio: Number($("precio").value),
    stock: Number($("stock").value),
    especificaciones: {
      color: $("color").value.trim(),
      talla: $("talla").value.trim(),
      peso: $("peso").value.trim()
    }
  };
  try {
    if (id) {
      await api(`/bicicletas/${id}`, { method: "PUT", body: JSON.stringify(datos) });
      mostrarMensaje("Bicicleta modificada correctamente.");
    } else {
      await api("/bicicletas", { method: "POST", body: JSON.stringify(datos) });
      mostrarMensaje("Bicicleta agregada correctamente.");
    }
    cerrarFormulario();
    await cargarTodo();
  } catch (error) {
    mostrarMensaje(error.message, true);
  }
});

// Generar token al iniciar la pagina
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await generarToken();
    await cargarTodo();
  } catch (error) {
    mostrarMensaje(error.message, true);
  }
});
