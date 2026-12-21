// ==========================================
// 1. CONFIGURACIÓN Y ESTADO GLOBAL (CATEDRAL)
// ==========================================
const ZONAS_DISPONIBLES = ['salon', 'terraza', 'cava'];

let tables = [];
let reservasDisponibles = []; // Lista de reservas pendientes para tarjetas y select de zona
let selectedTableIds = [];    // Soporta 1 mesa o múltiples mesas juntadas
let isMultiSelectMode = false;
let isSearchMode = false;
let activeZone = 'salon';
let activeView = 'map';
let draggingElement = null;
let dragOffset = { x: 0, y: 0 };
let realtimePollingInterval = null;

// ==========================================
// 2. UTILIDADES GENERALES Y API HELPER
// ==========================================
const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
};

function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

async function apiFetch(url, { method = 'GET', body = null } = {}) {
    const headers = {
        'Accept': 'application/json',
        'X-CSRF-TOKEN': getCsrfToken()
    };

    const config = { method, headers };

    if (body !== null) {
        headers['Content-Type'] = 'application/json';
        config.body = JSON.stringify(body);
    }

    const response = await fetch(url, config);
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const errorMsg = (typeof data === 'object' && data !== null)
            ? (data.error || data.message)
            : null;
        throw new Error(errorMsg || `Error HTTP: ${response.status}`);
    }

    return data;
}

function getCurrentDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    return {
        date: `${year}-${month}-${day}`,
        time: `${hours}:${minutes}:00`,
        timeShort: `${hours}:${minutes}`,
        displayTime: now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }),
        displayDate: now.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    };
}

function aMinutos(horaStr) {
    if (!horaStr) return null;
    const match = String(horaStr).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
    if (!match) return null;

    let horas = parseInt(match[1], 10);
    const minutos = parseInt(match[2], 10);
    const periodo = match[3]?.toUpperCase();

    if (periodo === 'PM' && horas < 12) horas += 12;
    if (periodo === 'AM' && horas === 12) horas = 0;

    return horas * 60 + minutos;
}

function calcularHoraFin(horaInicio, duracionHoras = 2) {
    if (!horaInicio) return '';
    const minutosInicio = aMinutos(horaInicio);
    if (minutosInicio === null) return '';

    // Limita a 23:59 para mantener la validación de rango dentro de la misma fecha
    const minutosFin = Math.min(minutosInicio + (duracionHoras * 60), 23 * 60 + 59);
    const horas = Math.floor(minutosFin / 60);
    const minutos = minutosFin % 60;
    return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

function hayCruceHorario(inicioA, finA, inicioB, finB) {
    const a1 = aMinutos(inicioA);
    const a2 = aMinutos(finA);
    const b1 = aMinutos(inicioB);
    const b2 = aMinutos(finB);
    if ([a1, a2, b1, b2].includes(null)) return false;
    return a1 < b2 && a2 > b1;
}

function getActiveQueryParams() {
    const now = getCurrentDateTime();
    if (!isSearchMode) {
        return { fecha: now.date, hora: now.time };
    }

    const fechaInput = document.getElementById('reservation_date_control');
    const horaInput = document.getElementById('reservation_time_control');
    let hora = horaInput ? horaInput.value : '';
    if (hora && hora.length === 5) hora += ':00';

    return {
        fecha: fechaInput?.value || now.date,
        hora: hora || now.time
    };
}

// ==========================================
// 3. RELOJ EN TIEMPO REAL Y SINCRONIZACIÓN
// ==========================================
function iniciarRelojTiempoReal() {
    const relojInput = document.getElementById('reservation_time_control_real_time');
    const fechaLabel = document.getElementById('fecha_actual_label');

    const actualizarReloj = () => {
        const now = getCurrentDateTime();
        if (relojInput) relojInput.value = now.displayTime;
        if (fechaLabel) {
            fechaLabel.innerText = now.displayDate.charAt(0).toUpperCase() + now.displayDate.slice(1);
        }
    };

    actualizarReloj();
    setInterval(actualizarReloj, 1000);

    realtimePollingInterval = setInterval(() => {
        if (!isSearchMode) sincronizarDatos();
    }, 30000);
}

function toggleSearchMode(checked) {
    isSearchMode = checked;
    const fechaInput = document.getElementById('reservation_date_control');
    const horaInput = document.getElementById('reservation_time_control');

    if (fechaInput) fechaInput.disabled = !isSearchMode;
    if (horaInput) horaInput.disabled = !isSearchMode;

    sincronizarDatos();
}

async function sincronizarDatos() {
    await Promise.all([getTables(), obtenerReservas()]);
}

// ==========================================
// 4. PETICIONES DE DATOS (MESAS Y RESERVAS)
// ==========================================
async function getTables() {
    const { fecha, hora } = getActiveQueryParams();

    try {
        const params = new URLSearchParams();
        if (fecha) params.append('fecha', fecha);
        if (hora) params.append('hora', hora);

        const data = await apiFetch(`/listar_mesas?${params.toString()}`);
        const esFechaActualConsultada = String(fecha || '').substring(0, 10) === getCurrentDateTime().date;

        tables = data.map(item => {
            const rawStatus = item.status || 'disponible';
            let estadoCalculado = rawStatus;

            // En fechas distintas a hoy, ignora el estado manual 'ocupada' solo a nivel visual
            if (!esFechaActualConsultada && estadoCalculado === 'ocupada') {
                estadoCalculado = 'disponible';
            }

            if (item.is_occupied && item.reserva_info) {
                estadoCalculado = (item.reserva_info.state_mesa === 'bloqueada' || item.reserva_info.name === 'mesa_bloqueada')
                    ? 'bloqueada'
                    : 'reservada';
            }

            return { ...item, rawStatus, status: estadoCalculado };
        });

        renderActiveView();
        updateDailyKPIs();

        if (selectedTableIds.length > 0) {
            actualizarPanelDerecho();
        }
    } catch (error) {
        console.error('Error al obtener las mesas:', error);
    }
}

async function obtenerReservas() {
    const { fecha, hora } = getActiveQueryParams();

    try {
        const params = new URLSearchParams();
        if (fecha) params.append('fecha', fecha);
        if (hora) params.append('hora', hora);

        const data = await apiFetch(`/get_reservas_mesas?${params.toString()}`);
        reservasDisponibles = data.data || [];
        pintarTarjetas(reservasDisponibles);
    } catch (error) {
        console.error('Error al obtener las reservas:', error);
    }
}

function pintarTarjetas(reservas) {
    const contenedor = document.getElementById('container-reservas');
    if (!contenedor) return;

    if (reservas.length === 0) {
        contenedor.innerHTML = '<p class="text-white text-center small mt-3">No hay reservas confirmadas en este horario.</p>';
        return;
    }

    contenedor.innerHTML = reservas.map(reserva => {
        const label = reserva.label || '';
        const specialTime = reserva.special_time || '';
        const ninos = reserva.kids_count || '0';

        return `
            <div class="card border-0 shadow-lg rounded-4 bg-dark text-light mb-3 overflow-hidden" style="max-width: 24rem; transition: transform 0.2s ease;">
                <div class="card-header bg-transparent border-bottom border-secondary border-opacity-25 py-3 d-flex justify-content-between align-items-center">
                    <div class="d-flex align-items-center overflow-hidden">
                        <div class="bg-primary bg-opacity-10 text-primary rounded-circle d-flex align-items-center justify-content-center me-2 flex-shrink-0" style="width: 36px; height: 36px;">
                            <i class="fa-solid fa-user fa-sm"></i>
                        </div>
                        <span class="nombre_usuario fw-semibold text-truncate text-light">${reserva.name}</span>
                    </div>
                    <span class="badge bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50 rounded-pill px-2.5 py-1">
                        <i class="fa-solid fa-hashtag text-light me-1"></i><span class="id_reserva">${reserva.id}</span>
                    </span>
                </div>

                <div class="card-body py-3">
                    <div class="p-2 bg-secondary bg-opacity-10 rounded-3 mb-3 d-flex align-items-center justify-content-between border border-secondary border-opacity-10">
                        <div class="d-flex align-items-center text-light">
                            <i class="fa-solid fa-calendar-days text-primary fs-5 me-2"></i>
                            <span class="reservation_date fw-medium me-2">${reserva.reservation_date}</span>
                        </div>
                        <div class="d-flex align-items-center text-info">
                            <i class="fa-solid fa-clock me-2"></i>
                            <span class="reservation_time fw-bold me-2">${reserva.reservation_time}</span>
                        </div>
                    </div>

                    <div class="d-flex flex-wrap gap-2 mb-3">
                        <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-2.5 py-2 rounded-pill d-flex align-items-center">
                            <i class="fa-solid fa-users me-2"></i>
                            <span>Comensales: <strong class="comensales">${reserva.comensales || reserva.guests}</strong></span>
                        </span>
                        <span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25 px-2.5 py-2 rounded-pill d-flex align-items-center">
                            <i class="fa-solid fa-baby me-2"></i>
                            <span>Niños: <strong class="ninos">${ninos}</strong></span>
                        </span>
                    </div>

                    <div class="d-flex flex-wrap gap-1">
                        <span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 px-2 py-1 rounded-2">
                            <i class="fa-solid fa-utensils me-1"></i><span class="service">${reserva.service}</span>
                        </span>
                        ${label ? `<span class="badge bg-light bg-opacity-10 text-light border border-light border-opacity-25 px-2 py-1 rounded-2"><i class="fa-solid fa-tag me-1"></i>${label}</span>` : ''}
                        ${specialTime ? `<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 px-2 py-1 rounded-2"><i class="fa-solid fa-cake-candles me-1"></i>${specialTime}</span>` : ''}
                    </div>
                </div>

                <div class="card-footer bg-transparent border-top border-secondary border-opacity-25 py-3">
                    <button type="button" onclick="asignarReservaSegunSeleccion(event, ${reserva.id})" class="btn btn-success w-100 rounded-pill btn-asignar-reserva fw-semibold shadow-sm py-2 d-flex align-items-center justify-content-center gap-2">
                        <i class="fa-solid fa-circle-check"></i> Asignar Reserva
                    </button>
                </div>
            </div>
        `;
    }).join('');

    actualizarBotonesAsignar();
}

// ==========================================
// 5. ESTADO DE MESA Y MODALES DE BLOQUEO
// ==========================================
async function setTableStatus(nuevoEstado) {
    if (selectedTableIds.length === 0) {
        alert('Selecciona una mesa primero.');
        return;
    }

    const table = tables.find(t => t.id === selectedTableIds[0]);
    if (!table) return;

    if (table.reserva_info) {
        alert('No puedes cambiar el estado manual de una mesa que tiene una reserva o bloqueo horario asignado.');
        return;
    }

    try {
        await apiFetch(`/bloquear_mesa/${table.id}`, {
            method: 'PUT',
            body: { status: nuevoEstado }
        });

        table.rawStatus = nuevoEstado;
        table.status = nuevoEstado;
        renderActiveView();
        updateDailyKPIs();
        actualizarPanelDerecho();
    } catch (error) {
        console.error('Error al cambiar el estado de la mesa:', error);
        alert(error.message || 'No se pudo guardar el estado de la mesa en la base de datos.');
    }
}

function abrirModalBloquearMesa(tableId) {
    const table = tables.find(t => t.id === tableId);
    if (!table) return;

    const { fecha, hora } = getActiveQueryParams();
    const horaCorta = hora ? hora.substring(0, 5) : getCurrentDateTime().timeShort;

    document.getElementById('modal_bloqueo_mesa_id').value = table.id;
    setText('modal_bloqueo_mesa_lbl', table.number);
    document.getElementById('bloqueo_fecha').value = fecha;
    document.getElementById('bloqueo_hora_inicio').value = horaCorta;
    document.getElementById('bloqueo_hora_fin').value = calcularHoraFin(horaCorta, 2);
    document.getElementById('bloqueo_comensales').value = table.capacity || 1;

    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalBloquearMesa')).show();
}

async function confirmarBloqueoMesa() {
    const mesaId = parseInt(document.getElementById('modal_bloqueo_mesa_id').value, 10);
    const fecha = document.getElementById('bloqueo_fecha').value;
    const horaInicio = document.getElementById('bloqueo_hora_inicio').value;
    const horaFin = document.getElementById('bloqueo_hora_fin').value;
    const comensales = parseInt(document.getElementById('bloqueo_comensales').value, 10);
    const btnConfirmar = document.getElementById('btn-confirmar-bloqueo');

    if (!fecha || !horaInicio || !horaFin || !comensales || comensales < 1) {
        alert('Completa la fecha, rango de horas y un número válido de comensales.');
        return;
    }
    if (horaFin <= horaInicio) {
        alert('La hora de fin debe ser mayor a la hora de inicio.');
        return;
    }

    if (btnConfirmar) btnConfirmar.disabled = true;

    try {
        await apiFetch('/guardar_detalle_reserva', {
            method: 'POST',
            body: {
                id_mesas: [mesaId],
                id_mesa: mesaId,
                name: 'mesa_bloqueada',
                comensales,
                service: 'No_Aplica',
                ninos: 0,
                id_reserva: '999',
                reservation_date: fecha,
                reservation_time: horaInicio,
                reservation_out: horaFin,
                state_atention: 'Pendiente',
                state_mesa: 'bloqueada',
                state_asignation: 'asignado'
            }
        });

        bootstrap.Modal.getInstance(document.getElementById('modalBloquearMesa'))?.hide();
        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error al bloquear mesa por horario:', error);
        alert(error.message || 'No se pudo bloquear la mesa.');
    } finally {
        if (btnConfirmar) btnConfirmar.disabled = false;
    }
}

function llenarSelectReservasZona(defaults) {
    const selectReserva = document.getElementById('zona_select_reserva');
    if (!selectReserva) return;

    selectReserva.innerHTML = '';

    const manualOption = document.createElement('option');
    manualOption.value = '';
    manualOption.textContent = '-- Bloqueo manual (sin reserva previa) --';
    selectReserva.appendChild(manualOption);

    reservasDisponibles.forEach(r => {
        const pax = r.comensales || r.guests || 1;
        const horaRes = r.reservation_time ? r.reservation_time.substring(0, 5) : '--:--';
        const option = document.createElement('option');
        option.value = r.id;
        option.textContent = `#${r.id} - ${r.name} (${r.reservation_date} ${horaRes} | ${pax} Pax)`;
        selectReserva.appendChild(option);
    });

    selectReserva.value = '';

    selectReserva.onchange = () => {
        const reserva = reservasDisponibles.find(r => String(r.id) === selectReserva.value);
        if (reserva) {
            const horaRes = reserva.reservation_time ? reserva.reservation_time.substring(0, 5) : defaults.horaCorta;
            document.getElementById('zona_nombre_reserva').value = reserva.name || '';
            document.getElementById('zona_comensales').value = reserva.comensales || reserva.guests || 1;
            document.getElementById('zona_fecha').value = reserva.reservation_date || defaults.fecha;
            document.getElementById('zona_hora_inicio').value = horaRes;
            document.getElementById('zona_hora_fin').value = calcularHoraFin(horaRes, 2);
        } else {
            document.getElementById('zona_nombre_reserva').value = '';
            document.getElementById('zona_comensales').value = defaults.capacidadZona;
            document.getElementById('zona_fecha').value = defaults.fecha;
            document.getElementById('zona_hora_inicio').value = defaults.horaCorta;
            document.getElementById('zona_hora_fin').value = calcularHoraFin(defaults.horaCorta, 2);
        }
    };
}

function abrirModalBloquearZona(zona = activeZone) {
    const { fecha, hora } = getActiveQueryParams();
    const horaCorta = hora ? hora.substring(0, 5) : getCurrentDateTime().timeShort;

    const capacidadZona = tables
        .filter(t => t.zone === zona)
        .reduce((sum, t) => sum + Number(t.capacity || 0), 0) || 1;

    document.getElementById('modal_zona_slug').value = zona;
    setText('modal_zona_nombre_lbl', zona);
    document.getElementById('zona_nombre_reserva').value = '';
    document.getElementById('zona_comensales').value = capacidadZona;
    document.getElementById('zona_fecha').value = fecha;
    document.getElementById('zona_hora_inicio').value = horaCorta;
    document.getElementById('zona_hora_fin').value = calcularHoraFin(horaCorta, 2);

    llenarSelectReservasZona({ fecha, horaCorta, capacidadZona });

    const descInput = document.getElementById('zona_descripcion');
    const contador = document.getElementById('zona_desc_contador');
    if (descInput) {
        descInput.value = '';
        descInput.oninput = () => {
            if (contador) contador.innerText = descInput.value.length.toLocaleString();
        };
    }
    if (contador) contador.innerText = '0';

    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalBloquearZona')).show();
}

async function confirmarBloqueoZona() {
    const zone = document.getElementById('modal_zona_slug').value;
    const reservaSeleccionadaVal = document.getElementById('zona_select_reserva')?.value || '';
    const reservaParsed = reservaSeleccionadaVal ? parseInt(reservaSeleccionadaVal, 10) : NaN;
    const idReserva = Number.isInteger(reservaParsed);
    const esReservaReal = Number.isInteger(reservaParsed);

    const name = document.getElementById('zona_nombre_reserva').value.trim();
    const comensales = parseInt(document.getElementById('zona_comensales').value, 10);
    const fecha = document.getElementById('zona_fecha').value;
    const horaInicio = document.getElementById('zona_hora_inicio').value;
    const horaFin = document.getElementById('zona_hora_fin').value;
    const descripcion = document.getElementById('zona_descripcion').value;
    const btn = document.getElementById('btn-confirmar-bloqueo-zona');

    if (!name || !fecha || !horaInicio || !horaFin || !comensales || comensales < 1) {
        alert('Completa el nombre, fecha, rango de horas y número de comensales.');
        return;
    }
    if (horaFin <= horaInicio) {
        alert('La hora de fin debe ser mayor a la hora de inicio.');
        return;
    }

    if (btn) btn.disabled = true;

    try {
        const data = await apiFetch('/bloquear_zona', {
            method: 'POST',
            body: {
                zone,
                id_reserva: idReserva,
                name,
                comensales,
                reservation_date: fecha,
                reservation_time: horaInicio,
                reservation_out: horaFin,
                descripcion
            }
        });

        // Si se asoció una reserva existente, marcarla como asignada para quitarla de la lista izquierda
        if (esReservaReal) {
            await updateMesasAsignacion(idReserva);
        }

        bootstrap.Modal.getInstance(document.getElementById('modalBloquearZona'))?.hide();
        deselectTable();
        await sincronizarDatos();
        alert(data.message || `Zona ${zone} bloqueada correctamente.`);
    } catch (error) {
        console.error('Error al bloquear zona:', error);
        alert(error.message || 'No se pudo bloquear la zona.');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function abrirModalDescripcion(titulo, descripcion) {
    setText('modal_desc_titulo', titulo || 'Reserva');
    setText('modal_desc_contenido', descripcion || 'Sin descripción registrada.');
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalVerDescripcion')).show();
}

async function eliminarBloqueoIndividual(detalleId, boton = null) {
    if (boton) boton.disabled = true;
    try {
        await apiFetch(`/destroy_bloqueo_mesa/${detalleId}`, { method: 'DELETE' });
        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error al quitar bloqueo:', error);
        alert(error.message || 'Ocurrió un error al desbloquear la mesa.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function eliminarBloqueoZona(detalleId, boton = null, idReserva = null) {
    if (boton) boton.disabled = true;
    try {
        const data = await apiFetch(`/destroy_bloqueo_zona/${detalleId}`, { method: 'DELETE' });

        // Si la zona estaba vinculada a una reserva real, liberarla para que vuelva a aparecer pendiente
        if (idReserva && String(idReserva) !== '99') {
            await apiFetch(`/update_mesas_quitar_asignacion/${idReserva}`, { method: 'PUT' });
        }

        alert(data.message || 'Zona desbloqueada correctamente.');
        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error al quitar bloqueo de zona:', error);
        alert(error.message || 'Ocurrió un error al desbloquear la zona.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function procesarCierreBloqueoZona(detalleId, idReserva, nombre, accion) {
    const esReservaReal = Boolean(idReserva && String(idReserva) !== '999');
    const esAtendido = accion === 'atendido';

    const mensajeConfirmacion = esAtendido
        ? (esReservaReal
            ? `¿Marcar la reserva #${idReserva} ("${nombre}") como Atendida y liberar toda la zona?`
            : `¿Liberar la zona bloqueada "${nombre}" como atendida?`)
        : (esReservaReal
            ? `¿Confirmas marcar la reserva #${idReserva} ("${nombre}") como No Show y liberar toda la zona?`
            : `¿Confirmas marcar el bloqueo de zona "${nombre}" como No Show y liberar toda la zona?`);

    if (!confirm(mensajeConfirmacion)) return;

    const botones = [
        document.getElementById('btn-atendido-zona'),
        document.getElementById('btn-no-show-zona'),
        document.getElementById('btn-desasignar-zona')
    ].filter(Boolean);

    botones.forEach(btn => { btn.disabled = true; });

    try {
        let mensajeRespuesta = '';

        // 1. Solo actualiza la tabla de reservas si no es la reserva bandera 
        if (esReservaReal) {
            const endpoint = esAtendido
                ? `/mesas_atendido_state/${idReserva}`
                : `/admin_noshow_state/${idReserva}`;
            const method = esAtendido ? 'PUT' : 'POST';

            const stateData = await apiFetch(endpoint, { method });
            mensajeRespuesta = stateData.message || '';
        }

        // 2. Libera todas las mesas del bloqueo de zona (sin devolver la reserva a pendientes)
        const deleteData = await apiFetch(`/destroy_bloqueo_zona/${detalleId}`, { method: 'DELETE' });

        deselectTable();
        await sincronizarDatos();

        const mensajeFinal = mensajeRespuesta
            || deleteData.message
            || (esAtendido ? 'Zona marcada como atendida y liberada.' : 'Zona marcada como No Show y liberada.');
        alert(mensajeFinal);
    } catch (error) {
        console.error(`Error al procesar ${accion} en bloqueo de zona:`, error);
        alert(error.message || 'Ocurrió un error al actualizar el bloqueo de zona.');
    } finally {
        botones.forEach(btn => { btn.disabled = false; });
    }
}

function zona_atendido(detalleId, idReserva, nombre) {
    return procesarCierreBloqueoZona(detalleId, idReserva, nombre, 'atendido');
}

function zona_no_show(detalleId, idReserva, nombre) {
    return procesarCierreBloqueoZona(detalleId, idReserva, nombre, 'noshow');
}

// ==========================================
// 6. SELECCIÓN INDIVIDUAL Y JUNTAR MESAS
// ==========================================
function setMultiSelectUI(active) {
    isMultiSelectMode = active;
    const btn = document.getElementById('btn-juntar-mesas');
    if (btn) {
        btn.classList.toggle('btn-warning', isMultiSelectMode);
        btn.classList.toggle('btn-outline-secondary', !isMultiSelectMode);
        btn.innerHTML = isMultiSelectMode
            ? '<i class="fa-solid fa-link me-1"></i> Juntando Mesas (Activo)'
            : '<i class="fa-solid fa-link me-1"></i> Juntar Mesas';
    }
}

function toggleMultiSelectMode() {
    setMultiSelectUI(!isMultiSelectMode);
    if (!isMultiSelectMode && selectedTableIds.length > 1) {
        selectedTableIds = [selectedTableIds[0]];
        renderActiveView();
        actualizarPanelDerecho();
    }
}

function seleccionarTodasZona() {
    const zoneTables = tables.filter(t =>
        t.zone === activeZone && t.status !== 'ocupada' && t.status !== 'bloqueada'
    );
    selectedTableIds = zoneTables.map(t => t.id);
    setMultiSelectUI(true);
    renderActiveView();
    actualizarPanelDerecho();
}

function selectTable(id, isCtrlPressed = false) {
    if (isMultiSelectMode || isCtrlPressed) {
        selectedTableIds = selectedTableIds.includes(id)
            ? selectedTableIds.filter(tid => tid !== id)
            : [...selectedTableIds, id];
    } else {
        selectedTableIds = [id];
    }

    renderActiveView();
    actualizarPanelDerecho();
}

function deselectTable() {
    selectedTableIds = [];
    document.getElementById('empty-state-sidebar')?.classList.remove('d-none');
    document.getElementById('editor-form-sidebar')?.classList.add('d-none');
    setText('id_mesa', '-');
    renderActiveView();
    actualizarBotonesAsignar();
}

function actualizarBotonesAsignar() {
    const botones = document.querySelectorAll('.btn-asignar-reserva');
    const esMultimesa = selectedTableIds.length > 1;

    botones.forEach(btn => {
        if (esMultimesa) {
            btn.classList.remove('btn-success');
            btn.classList.add('btn-warning', 'text-dark', 'fw-bold');
            btn.innerHTML = `<i class="fa-solid fa-object-group"></i> Asignar a ${selectedTableIds.length} Mesas`;
        } else {
            btn.classList.remove('btn-warning', 'text-dark', 'fw-bold');
            btn.classList.add('btn-success');
            btn.innerHTML = `<i class="fa-solid fa-circle-check"></i> Asignar Reserva`;
        }
    });
}

// ==========================================
// 7. PANEL DERECHO (DETALLE DE MESA / RESERVA)
// ==========================================
function updateStatusButtonsInSidebar(status, disabled = false) {
    const btnDisponible = document.getElementById('status-btn-disponible');
    const btnOcupada = document.getElementById('status-btn-ocupada');
    const btnBloquear = document.getElementById('btn-bloquear-mesa');

    if (btnDisponible) {
        btnDisponible.disabled = disabled;
        btnDisponible.className = status === 'disponible'
            ? 'btn btn-success text-white fw-bold w-100 btn-sm text-start p-2 d-flex align-items-center gap-2'
            : 'btn btn-outline-success w-100 btn-sm text-start p-2 d-flex align-items-center gap-2';
    }

    if (btnOcupada) {
        btnOcupada.disabled = disabled;
        btnOcupada.className = status === 'ocupada'
            ? 'btn btn-danger text-white fw-bold w-100 btn-sm text-start p-2 d-flex align-items-center gap-2'
            : 'btn btn-outline-danger w-100 btn-sm text-start p-2 d-flex align-items-center gap-2';
    }

    if (btnBloquear) {
        btnBloquear.disabled = disabled;
    }
}

function configurarBotonDescripcion(btnId, titulo, descripcion) {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    if (descripcion && descripcion.trim() !== '') {
        btn.classList.remove('d-none');
        btn.onclick = () => abrirModalDescripcion(titulo, descripcion);
    } else {
        btn.classList.add('d-none');
    }
}

function actualizarPanelDerecho() {
    const emptyState = document.getElementById('empty-state-sidebar');
    const editorForm = document.getElementById('editor-form-sidebar');
    const reservaContainer = document.getElementById('sidebar-reservation-list');
    const blockedCard = document.getElementById('sidebar-blocked-card');
    const zoneBlockedCard = document.getElementById('sidebar-zone-blocked-card');

    if (selectedTableIds.length === 0) {
        deselectTable();
        return;
    }

    emptyState?.classList.add('d-none');
    editorForm?.classList.remove('d-none');

    const ocultarTarjetas = () => {
        reservaContainer?.classList.add('d-none');
        blockedCard?.classList.add('d-none');
        zoneBlockedCard?.classList.add('d-none');
    };

    const selectedTables = tables.filter(t => selectedTableIds.includes(t.id));

    // Caso A: Múltiples mesas seleccionadas (Juntar mesas o Zona completa)
    if (selectedTables.length > 1) {
        const totalPax = selectedTables.reduce((acc, t) => acc + Number(t.capacity), 0);
        const nombres = selectedTables.map(t => t.number).join(' + ');

        setText('id_mesa', `${nombres} (${totalPax} Pax)`);
        ocultarTarjetas();
        updateStatusButtonsInSidebar('', true);
        actualizarBotonesAsignar();
        return;
    }

    // Caso B: Una sola mesa seleccionada
    const table = selectedTables[0];
    if (!table) return;

    setText('id_mesa', `${table.id}`);

    const btnBloquear = document.getElementById('btn-bloquear-mesa');
    if (btnBloquear) {
        btnBloquear.onclick = () => abrirModalBloquearMesa(table.id);
        btnBloquear.innerHTML = '<i class="fa-solid fa-lock me-1"></i> Bloquear Mesa';
    }

    ocultarTarjetas();

    if (table.reserva_info) {
        const r = table.reserva_info;
        const horaInicio = r.reservation_time ? r.reservation_time.substring(0, 5) : '--:--';
        const horaFin = r.reservation_out ? r.reservation_out.substring(0, 5) : '--:--';

        if (r.state_atention === 'ZONA BLOQUEADA') {
            zoneBlockedCard?.classList.remove('d-none');
            setText('zona_card_name', r.name || 'Sin nombre');
            setText('zona_card_service', r.service || 'Zona Bloqueada');
            setText('zona_card_date', r.reservation_date || '--');
            setText('zona_card_time_in', horaInicio);
            setText('zona_card_time_out', horaFin);

            configurarBotonDescripcion('btn-ver-descripcion-zona', r.name, r.descripcion);

            const btnAtendidoZona = document.getElementById('btn-atendido-zona');
            if (btnAtendidoZona) {
                btnAtendidoZona.onclick = () => zona_atendido(r.id, r.id_reserva, r.name || 'Sin nombre');
            }

            const btnNoShowZona = document.getElementById('btn-no-show-zona');
            if (btnNoShowZona) {
                btnNoShowZona.onclick = () => zona_no_show(r.id, r.id_reserva, r.name || 'Sin nombre');
            }

            const btnDesasignarZona = document.getElementById('btn-desasignar-zona');
            if (btnDesasignarZona) {
                btnDesasignarZona.onclick = async () => {
                    if (!confirm(`¿Deseas quitar el bloqueo de zona para "${r.name}"?`)) return;
                    await eliminarBloqueoZona(r.id, btnDesasignarZona, r.id_reserva);
                };
            }
        } else if (r.name === 'mesa_bloqueada') {
            blockedCard?.classList.remove('d-none');
            setText('bloqueo_card_date', r.reservation_date);
            setText('bloqueo_card_horario', `${horaInicio} - ${horaFin}`);
            setText('bloqueo_card_pax', `Comensales: ${r.comensales}`);

            const btnDesasignarBloqueo = document.getElementById('btn-desasignar-bloqueo');
            if (btnDesasignarBloqueo) {
                btnDesasignarBloqueo.onclick = async () => {
                    if (!confirm(`¿Deseas quitar el bloqueo de la mesa ${table.number}?`)) return;
                    await eliminarBloqueoIndividual(r.id, btnDesasignarBloqueo);
                };
            }
        } else {
            reservaContainer?.classList.remove('d-none');
            setText('reserva_cliente_name', r.name || 'Sin nombre');
            setText('reserva_id_lbl', `${r.id_reserva}`);
            setText('reserva_date_lbl', r.reservation_date);
            setText('reserva_horario_lbl', `${horaInicio} - ${horaFin}`);
            setText('reserva_pax_lbl', `Comensales: ${r.comensales} | Niños: ${r.ninos ?? 0}`);
            setText('reserva_servicio_lbl', r.service || 'General');
            setText('reserva_estado_atencion', r.state_atention || 'Pendiente');

            configurarBotonDescripcion('btn-ver-descripcion', r.name, r.descripcion);
        }
    }

    updateStatusButtonsInSidebar(table.status, Boolean(table.reserva_info));
    actualizarBotonesAsignar();
}

// ==========================================
// 8. ASIGNACIÓN Y GESTIÓN DE RESERVAS
// ==========================================
function obtenerErrorBloqueoLocal(mesasIds, fecha, horaInicio, horaFin) {
    const seleccionadas = tables.filter(t => mesasIds.includes(t.id));
    const fechaNormalizada = String(fecha || '').substring(0, 10);
    const esDiaActual = fechaNormalizada === getCurrentDateTime().date;

    // 1. Estado manual en BD:
    // - 'bloqueada' aplica para cualquier fecha.
    // - 'ocupada' solo bloquea asignaciones del día actual.
    const manuales = seleccionadas.filter(t => {
        if (t.rawStatus === 'bloqueada') return true;
        if (t.rawStatus === 'ocupada') return esDiaActual;
        return false;
    });

    if (manuales.length > 0) {
        const nombres = manuales.map(t => {
            const etiqueta = t.rawStatus === 'ocupada' ? 'ocupada hoy' : 'bloqueada';
            return `${t.number} (${etiqueta})`;
        }).join(', ');
        return `No se puede asignar la reserva. Mesas no disponibles: ${nombres}`;
    }

    // 2. Bloqueo de zona visible para esa misma fecha y rango
    const zonasSeleccionadas = [...new Set(seleccionadas.map(t => t.zone))];
    const bloqueoZona = tables.find(t =>
        zonasSeleccionadas.includes(t.zone) &&
        t.reserva_info?.state_atention === 'ZONA BLOQUEADA' &&
        String(t.reserva_info.reservation_date || '').substring(0, 10) === fechaNormalizada &&
        hayCruceHorario(horaInicio, horaFin, t.reserva_info.reservation_time, t.reserva_info.reservation_out)
    );
    if (bloqueoZona) {
        const r = bloqueoZona.reserva_info;
        const ini = r.reservation_time.substring(0, 5);
        const fin = r.reservation_out.substring(0, 5);
        return `No se puede asignar: la zona ${bloqueoZona.zone.toUpperCase()} está bloqueada de ${ini} a ${fin} (${r.name}).`;
    }

    // 3. Bloqueo individual o reserva cargada en esa misma fecha y rango
    const enConflicto = seleccionadas.filter(t =>
        t.reserva_info &&
        String(t.reserva_info.reservation_date || '').substring(0, 10) === fechaNormalizada &&
        hayCruceHorario(horaInicio, horaFin, t.reserva_info.reservation_time, t.reserva_info.reservation_out)
    );
    if (enConflicto.length > 0) {
        const detalle = enConflicto.map(t => {
            const r = t.reserva_info;
            const ini = r.reservation_time.substring(0, 5);
            const fin = r.reservation_out.substring(0, 5);
            const motivo = (r.state_mesa === 'bloqueada' || r.name === 'mesa_bloqueada')
                ? `bloqueada ${ini}-${fin}`
                : `reservada ${ini}-${fin}`;
            return `${t.number} (${motivo})`;
        }).join(', ');
        return `Conflicto de horario en: ${detalle}.`;
    }

    return null;
}

async function asignarReservaSegunSeleccion(event, idReserva) {
    if (selectedTableIds.length === 0) {
        alert('Selecciona al menos una mesa antes de asignar la reserva.');
        return;
    }

    if (selectedTableIds.length > 1) {
        await store_detalle_reserva_multimesa(event, idReserva);
    } else {
        await store_detalle_reserva(event, idReserva);
    }
}

async function enviarAsignacionReserva(event, idReserva, { endpoint, esMultimesa = false }) {
    if (selectedTableIds.length === 0) {
        alert('Selecciona al menos una mesa antes de asignar la reserva.');
        return;
    }

    const boton = event.currentTarget;
    const tarjeta = boton.closest('.card');

    const id_reserva = idReserva || tarjeta.querySelector('.id_reserva').textContent.trim();
    const reservation_date = tarjeta.querySelector('.reservation_date').textContent.trim();
    const reservation_time = tarjeta.querySelector('.reservation_time').textContent.trim();
    const reservation_out = calcularHoraFin(reservation_time, 2);

    const errorLocal = obtenerErrorBloqueoLocal(
        selectedTableIds,
        reservation_date,
        reservation_time,
        reservation_out
    );

    if (errorLocal) {
        alert(errorLocal);
        return;
    }

    boton.disabled = true;

    const payload = {
        id_mesas: selectedTableIds,
        id_mesa: selectedTableIds[0],
        zone: activeZone,
        name: tarjeta.querySelector('.nombre_usuario').textContent.trim(),
        comensales: parseInt(tarjeta.querySelector('.comensales').textContent.trim(), 10) || 1,
        service: tarjeta.querySelector('.service').textContent.trim(),
        ninos: parseInt(tarjeta.querySelector('.ninos').textContent.trim(), 10) || 0,
        id_reserva,
        reservation_date,
        reservation_time,
        reservation_out,
        state_atention: esMultimesa ? 'Reserva Multimesa' : 'Pendiente',
        state_mesa: 'reservada',
        state_asignation: 'asignado'
    };

    try {
        const data = await apiFetch(endpoint, { method: 'POST', body: payload });
        await updateMesasAsignacion(id_reserva);

        tarjeta.remove();
        setMultiSelectUI(false);
        deselectTable();
        await sincronizarDatos();

        if (esMultimesa && data.message) {
            alert(data.message);
        }
    } catch (error) {
        console.error(`Error en ${endpoint}:`, error);
        alert(error.message || 'No se pudo asignar la reserva.');
        boton.disabled = false;
    }
}

function store_detalle_reserva(event, idReserva) {
    return enviarAsignacionReserva(event, idReserva, {
        endpoint: '/guardar_detalle_reserva',
        esMultimesa: false
    });
}

function store_detalle_reserva_multimesa(event, idReserva) {
    return enviarAsignacionReserva(event, idReserva, {
        endpoint: '/guardar_detalle_reserva_multimesa',
        esMultimesa: true
    });
}

function updateMesasAsignacion(id) {
    return apiFetch(`/update_mesas_asignacion/${id}`, { method: 'POST' });
}

async function eliminarDetalleReserva(id_reserva, boton = null) {
    if (boton) boton.disabled = true;
    try {
        await apiFetch(`/destroy_detalle_reserva/${id_reserva}`, { method: 'DELETE' });
        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error en eliminarDetalleReserva:', error);
        alert(error.message || 'Ocurrió un error al liberar la mesa.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function mesas_atendido() {
    const reservaId = document.getElementById('reserva_id_lbl')?.textContent.trim();
    const boton = document.getElementById('btn-atendido');

    if (!reservaId || reservaId === '-') {
        alert('No hay una reserva seleccionada.');
        return;
    }

    if (boton) boton.disabled = true;
    try {
        const data = await apiFetch(`/mesas_atendido_state/${reservaId}`, { method: 'PUT' });
        await eliminarDetalleReserva(reservaId);
        alert(data.message || 'Reserva Atendida');
    } catch (error) {
        console.error('Error en mesas_atendido:', error);
        alert(error.message || 'Ocurrió un error al marcar como atendida.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function mesas_no_show() {
    const reservaId = document.getElementById('reserva_id_lbl')?.textContent.trim();
    const boton = document.getElementById('btn-no-show');

    if (!reservaId || reservaId === '-') {
        alert('No hay una reserva seleccionada.');
        return;
    }

    if (!confirm(`¿Confirmas marcar la reserva #${reservaId} como No Show y liberar la(s) mesa(s)?`)) {
        return;
    }

    if (boton) boton.disabled = true;
    try {
        const data = await apiFetch(`/admin_noshow_state/${reservaId}`, { method: 'POST' });
        await eliminarDetalleReserva(reservaId);
        alert(data.message || 'Reserva marcada como No Show.');
    } catch (error) {
        console.error('Error en mesas_no_show:', error);
        alert(error.message || 'Ocurrió un error al procesar No Show.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

// ==========================================
// 9. RENDERIZADO DEL PLANO (CROQUIS CATEDRAL) Y LISTA
// ==========================================
function setZone(zoneName) {
    activeZone = zoneName;
    ZONAS_DISPONIBLES.forEach(z => {
        const btn = document.getElementById(`zone-${z}`);
        if (btn) {
            btn.className = z === zoneName
                ? 'btn btn-sm btn-dark active fw-semibold rounded-2 px-3'
                : 'btn btn-sm text-secondary fw-semibold rounded-2 px-3';
        }
    });
    deselectTable();
    renderActiveView();
    updateDailyKPIs();
}

function switchView(viewName) {
    activeView = viewName;
    const isMap = viewName === 'map';

    const mapBtn = document.getElementById('view-map-btn');
    const listBtn = document.getElementById('view-list-btn');
    if (mapBtn) mapBtn.className = isMap ? 'btn btn-amber btn-sm rounded-2' : 'btn btn-sm text-secondary rounded-2';
    if (listBtn) listBtn.className = !isMap ? 'btn btn-amber btn-sm rounded-2' : 'btn btn-sm text-secondary rounded-2';

    document.getElementById('view-map')?.classList.toggle('d-none', !isMap);
    document.getElementById('view-list')?.classList.toggle('d-none', isMap);

    renderActiveView();
}

function filterTables() {
    renderActiveView();
}

function renderActiveView() {
    if (activeView === 'map') renderFloorplan();
    else renderTableList();
}

function getFilteredZoneTables() {
    const statusFilter = document.getElementById('filter-status')?.value || 'todos';
    return tables.filter(t => t.zone === activeZone && (statusFilter === 'todos' || t.status === statusFilter));
}

function renderFloorplan() {
    const container = document.getElementById('interactive-map');
    if (!container) return;
    container.innerHTML = '';

    // Mostrar croquis estructural exclusivamente en Salón Catedral
    const mostrarCroquisSalon = activeZone === 'salon';
    ['visual-decor-bar-1', 'visual-decor-bar-2', 'visual-decor-bar-3', 'visual-decor-kitchen-2']
        .forEach(id => document.getElementById(id)?.classList.toggle('d-none', !mostrarCroquisSalon));

    const fragment = document.createDocumentFragment();

    getFilteredZoneTables().forEach(table => {
        const tableEl = document.createElement('div');
        tableEl.id = `map-table-${table.id}`;
        tableEl.style.position = 'absolute';
        tableEl.style.cursor = 'grab';
        tableEl.className = `table-shadow transition-state d-flex flex-column align-items-center justify-content-center p-2 border border-2 user-select-none ${table.shape === 'round' ? 'rounded-circle' : 'rounded-4'} table-${table.status}`;

        if (selectedTableIds.includes(table.id)) {
            tableEl.classList.add('table-selected', 'border-warning', 'border-3');
        }

       let sizeStyle = { width: '100px', height: '80px', fontSize: '0.75rem' };
        if (table.capacity === 1) {
            sizeStyle = { width: '50px', height: '50px', fontSize: '0.7rem' };
        } else if (table.capacity === 2) {
            sizeStyle = { width: '90px', height: '55px', fontSize: '0.7rem' };
        }else if (table.activeZone === 'cava' && table.capacity === 2) {
            sizeStyle = { width: '150px', height: '150px', fontSize: '0.7rem' };
        }else if (table.capacity === 4) {
            sizeStyle = { width: '115px', height: '70px', fontSize: '0.85rem' };
        }else if (table.capacity === 5) {
            sizeStyle = { width: '125px', height: '70px', fontSize: '0.85rem' };
        }else if (table.capacity === 6) {
            sizeStyle = { width: '140px', height: '65px', fontSize: '0.85rem' };
        } else if (table.capacity === 7) {
            sizeStyle = { width: '150px', height: '110px', fontSize: '1rem' };
        }else if (table.capacity === 8) {
            sizeStyle = { width: '100px', height: '180px', fontSize: '1rem' };
        }

        if (table.shape === 'large') {
    const altoActual = parseInt(sizeStyle.height);
    const anchoActual = parseInt(sizeStyle.width);
    
    // Si el ancho es mayor que el alto, invertimos las dimensiones para que quede vertical
    if (anchoActual > altoActual) {
        sizeStyle.width = `${altoActual}px`;
        sizeStyle.height = `${anchoActual}px`;
    }

    
    }
        Object.assign(tableEl.style, sizeStyle, { left: `${table.x}px`, top: `${table.y}px` });

        const lockIcon = table.status === 'bloqueada' ? '<i class="fa-solid fa-lock text-secondary mb-1"></i>' : '';
        const badgeTexto = table.reserva_info?.name === 'mesa_bloqueada' ? 'Bloqueada' : table.reserva_info?.name;
        const reservaBadge = table.reserva_info
            ? `<div class="badge bg-dark bg-opacity-75 text-warning text-truncate mt-1" style="max-width: 95%; font-size: 10px;">${badgeTexto}</div>`
            : '';

        tableEl.innerHTML = `
            ${lockIcon}
            <div class="fw-bold text-white leading-none">${table.number}</div>
            <div class="fw-semibold opacity-75" style="font-size: 12px;">${table.capacity} Pax</div>
            ${reservaBadge}
        `;

        tableEl.addEventListener('click', (e) => {
            e.stopPropagation();
            selectTable(table.id, e.ctrlKey || e.metaKey);
        });

        tableEl.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            draggingElement = table;
            const rect = tableEl.getBoundingClientRect();
            dragOffset.x = e.clientX - rect.left;
            dragOffset.y = e.clientY - rect.top;
            tableEl.classList.remove('transition-state');
            tableEl.style.cursor = 'grabbing';
        });

        fragment.appendChild(tableEl);
    });

    container.appendChild(fragment);
}



document.addEventListener('mouseup', () => {
    if (!draggingElement) return;
    const tableEl = document.getElementById(`map-table-${draggingElement.id}`);
    if (tableEl) {
        tableEl.classList.add('transition-state');
        tableEl.style.cursor = 'grab';
    }
    draggingElement = null;
});

function renderTableList() {
    const tbody = document.getElementById('list-tables-body');
    if (!tbody) return;

    const filtered = getFilteredZoneTables();
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-5 text-center text-secondary">No se encontraron mesas.</td></tr>`;
        return;
    }

    const badgeMap = {
        disponible: '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 rounded-pill">Disponible</span>',
        ocupada: '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 rounded-pill">Ocupada</span>',
        reservada: '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 rounded-pill">Reservada</span>',
        bloqueada: '<span class="badge bg-secondary bg-opacity-10 text-secondary border border-secondary border-opacity-25 rounded-pill">Bloqueada</span>'
    };

    const fragment = document.createDocumentFragment();
    filtered.forEach(table => {
        const tr = document.createElement('tr');
        tr.className = selectedTableIds.includes(table.id) ? 'table-active text-white' : '';
        tr.style.cursor = 'pointer';
        tr.onclick = () => selectTable(table.id);
        tr.innerHTML = `
            <td class="py-3 px-4 fw-bold text-white">${table.number}</td>
            <td class="py-3 px-4 text-capitalize">${table.zone}</td>
            <td class="py-3 px-4 fw-semibold">${table.capacity} pax</td>
            <td class="py-3 px-4 text-capitalize">${table.shape === 'round' ? 'Redonda' : 'Cuadrada'}</td>
            <td class="py-3 px-4">${badgeMap[table.status] || badgeMap.bloqueada}</td>
            <td class="py-3 px-4 text-end"><i class="fa-solid fa-chevron-right text-secondary"></i></td>
        `;
        fragment.appendChild(tr);
    });

    tbody.innerHTML = '';
    tbody.appendChild(fragment);
}

// ==========================================
// 10. KPIS
// ==========================================
function updateDailyKPIs() {
    const zoneTables = tables.filter(t => t.zone === activeZone);
    const counts = { disponible: 0, ocupada: 0, reservada: 0, bloqueada: 0 };
    let totalSeats = 0;
    let operativas = 0;

    zoneTables.forEach(t => {
        if (counts[t.status] !== undefined) counts[t.status]++;
        if (t.status !== 'bloqueada') {
            totalSeats += Number(t.capacity);
            operativas++;
        }
    });

    setText('lbl-count-disponibles', counts.disponible);
    setText('lbl-count-ocupadas', counts.ocupada);
    setText('lbl-count-reservadas', counts.reservada);
    setText('lbl-count-mantenimiento', counts.bloqueada);
    setText('lbl-total-seats', `${totalSeats} pax`);

    const rate = operativas > 0 ? Math.round(((counts.ocupada + counts.reservada) / operativas) * 100) : 0;
    setText('lbl-occupancy-rate', `${rate}%`);
}

// ==========================================
// 11. INICIALIZACIÓN Y LISTENERS
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const now = getCurrentDateTime();
    const fechaInput = document.getElementById('reservation_date_control');
    const horaInput = document.getElementById('reservation_time_control');
    const horaFinInput = document.getElementById('reservation_time_end_control');
    const zonaHoraInicio = document.getElementById('zona_hora_inicio');
    const zonaHoraFin = document.getElementById('zona_hora_fin');
    const checkBuscar = document.getElementById('check-buscar');
    const botonQuitar = document.getElementById('btn-quitar-asignacion');

    if (fechaInput) {
        fechaInput.value = now.date;
        fechaInput.disabled = true;
        fechaInput.addEventListener('change', () => { if (isSearchMode) sincronizarDatos(); });
    }

    if (horaInput) {
        horaInput.disabled = true;
        horaInput.addEventListener('change', () => {
            if (horaFinInput) horaFinInput.value = calcularHoraFin(horaInput.value, 2);
            if (isSearchMode) sincronizarDatos();
        });
    }

    if (zonaHoraInicio && zonaHoraFin) {
        zonaHoraInicio.addEventListener('change', () => {
            if (zonaHoraInicio.value) {
                zonaHoraFin.value = calcularHoraFin(zonaHoraInicio.value, 2);
            }
        });
    }

    if (checkBuscar) {
        checkBuscar.checked = false;
        checkBuscar.addEventListener('change', (e) => toggleSearchMode(e.target.checked));
    }

    if (botonQuitar) {
        botonQuitar.addEventListener('click', async () => {
            const reservaId = document.getElementById('reserva_id_lbl')?.textContent.trim();
            if (!reservaId || reservaId === '-') return;

            botonQuitar.disabled = true;
            try {
                await apiFetch(`/update_mesas_quitar_asignacion/${reservaId}`, { method: 'PUT' });
                await eliminarDetalleReserva(reservaId, botonQuitar);
                alert('¡Asignación quitada con éxito!');
            } catch (error) {
                console.error('Error al quitar asignación:', error);
                alert(error.message || 'Ocurrió un error inesperado.');
            } finally {
                botonQuitar.disabled = false;
            }
        });
    }

    iniciarRelojTiempoReal();
    sincronizarDatos();
});