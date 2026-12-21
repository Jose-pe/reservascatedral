// ==========================================
// 1. ESTADO GLOBAL DE LA APLICACIÓN (CATEDRAL)
// ==========================================
let tables = [];
let selectedTableIds = []; // Soporta 1 mesa o múltiples mesas juntadas
let isMultiSelectMode = false;
let isSearchMode = false;
let activeZone = "salon";
let activeView = "map";
let draggingElement = null;
let dragOffset = { x: 0, y: 0 };
let realtimePollingInterval = null;

const ZONAS_CATEDRAL = ['salon', 'terraza', 'cava'];

// ==========================================
// 2. UTILIDADES DE FECHA, HORA Y CSRF
// ==========================================
function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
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

function calcularHoraFin(horaInicio, duracionHoras = 2) {
    if (!horaInicio) return '';
    let [horas, minutos] = horaInicio.split(':').map(Number);
    horas = (horas + duracionHoras) % 24;
    return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

function getActiveQueryParams() {
    if (isSearchMode) {
        const fechaInput = document.getElementById('reservation_date_control');
        const horaInput = document.getElementById('reservation_time_control');
        let hora = horaInput ? horaInput.value : '';
        if (hora && hora.length === 5) hora += ':00';

        return {
            fecha: fechaInput ? fechaInput.value : getCurrentDateTime().date,
            hora: hora || getCurrentDateTime().time
        };
    } else {
        const now = getCurrentDateTime();
        return {
            fecha: now.date,
            hora: now.time
        };
    }
}

// ==========================================
// 3. RELOJ EN TIEMPO REAL Y MODO BÚSQUEDA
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
        if (!isSearchMode) {
            sincronizarDatos();
        }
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
// 4. PETICIONES AL BACKEND (MESAS Y RESERVAS)
// ==========================================
async function getTables() {
    const { fecha, hora } = getActiveQueryParams();

    try {
        const params = new URLSearchParams();
        if (fecha) params.append('fecha', fecha);
        if (hora) params.append('hora', hora);

        const response = await fetch(`/listar_mesas?${params.toString()}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
        const data = await response.json();

        tables = data.map(item => {
            let estadoCalculado = item.status || 'disponible';

            if (item.is_occupied && item.reserva_info) {
                estadoCalculado = (item.reserva_info.state_mesa === 'bloqueada' || item.reserva_info.name === 'mesa_bloqueada')
                    ? 'bloqueada'
                    : 'reservada';
            }

            return { ...item, status: estadoCalculado };
        });

        renderActiveView();
        updateDailyKPIs();

        if (selectedTableIds.length === 1) {
            actualizarPanelDerecho();
        }
    } catch (error) {
        console.error('Error al obtener las mesas:', error);
    }
}

function pintarTarjetas(reservas) {
    const contenedor = document.getElementById('container-reservas');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    if (reservas.length === 0) {
        contenedor.innerHTML = '<p class="text-white text-center small mt-3">No hay reservas confirmadas en este horario.</p>';
        return;
    }

    reservas.forEach(reserva => {
        const label = reserva.label ? reserva.label : '';
        const specialTime = reserva.special_time ? reserva.special_time : '';
        const ninos = reserva.kids_count ? reserva.kids_count : '0';

        const cardHtml = `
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
                    <button type="button" onclick="store_detalle_reserva(event, ${reserva.id})" class="btn btn-success w-100 rounded-pill fw-semibold shadow-sm py-2 d-flex align-items-center justify-content-center gap-2">
                        <i class="fa-solid fa-circle-check"></i> Asignar Reserva
                    </button>
                </div>
            </div>
        `;

        contenedor.innerHTML += cardHtml;
    });
}

async function obtenerReservas() {
    const { fecha, hora } = getActiveQueryParams();

    try {
        const params = new URLSearchParams();
        if (fecha) params.append('fecha', fecha);
        if (hora) params.append('hora', hora);

        const response = await fetch(`/get_reservas_mesas?${params.toString()}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
        const data = await response.json();
        pintarTarjetas(data.data || []);
    } catch (error) {
        console.error('Error al obtener las reservas:', error);
    }
}

// ==========================================
// 5. ESTADO DE MESA, BLOQUEO POR MODAL Y ZONAS
// ==========================================
async function setTableStatus(nuevoEstado) {
    if (selectedTableIds.length === 0) {
        alert('Selecciona una mesa primero.');
        return;
    }

    const tableId = selectedTableIds[0];
    const table = tables.find(t => t.id === tableId);
    if (!table) return;

    if (table.reserva_info) {
        alert('No puedes cambiar el estado manual de una mesa que tiene una reserva o bloqueo horario asignado.');
        return;
    }

    try {
        const response = await fetch(`/bloquear_mesa/${table.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            },
            body: JSON.stringify({ status: nuevoEstado })
        });

        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

        table.status = nuevoEstado;
        renderActiveView();
        updateDailyKPIs();
        actualizarPanelDerecho();
    } catch (error) {
        console.error('Error al cambiar el estado de la mesa:', error);
        alert('No se pudo guardar el estado de la mesa en la base de datos.');
    }
}

function abrirModalBloquearMesa(tableId) {
    const table = tables.find(t => t.id === tableId);
    if (!table) return;

    const { fecha, hora } = getActiveQueryParams();
    const horaCorta = hora ? hora.substring(0, 5) : getCurrentDateTime().timeShort;

    document.getElementById('modal_bloqueo_mesa_id').value = table.id;
    document.getElementById('modal_bloqueo_mesa_lbl').innerText = table.number;
    document.getElementById('bloqueo_fecha').value = fecha;
    document.getElementById('bloqueo_hora_inicio').value = horaCorta;
    document.getElementById('bloqueo_hora_fin').value = calcularHoraFin(horaCorta, 2);
    document.getElementById('bloqueo_comensales').value = table.capacity || 1;

    const modalEl = document.getElementById('modalBloquearMesa');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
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

    const payload = {
        id_mesas: [mesaId],
        id_mesa: mesaId,
        name: "mesa_bloqueada",
        comensales: comensales,
        service: "No_Aplica",
        ninos: 0,
        id_reserva: "999",
        reservation_date: fecha,
        reservation_time: horaInicio,
        reservation_out: horaFin,
        state_atention: "Pendiente",
        state_mesa: "bloqueada",
        state_asignation: "asignado"
    };

    if (btnConfirmar) btnConfirmar.disabled = true;

    try {
        const response = await fetch('/guardar_detalle_reserva', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || `Error HTTP: ${response.status}`);
        }

        const modalEl = document.getElementById('modalBloquearMesa');
        bootstrap.Modal.getInstance(modalEl)?.hide();

        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error al bloquear mesa por horario:', error);
        alert(error.message || 'No se pudo bloquear la mesa.');
    } finally {
        if (btnConfirmar) btnConfirmar.disabled = false;
    }
}

async function eliminarBloqueoIndividual(detalleId, boton = null) {
    if (boton) boton.disabled = true;

    try {
        const response = await fetch(`/destroy_bloqueo_mesa/${detalleId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'No se pudo quitar el bloqueo.');
        }

        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error al quitar bloqueo:', error);
        alert(error.message || 'Ocurrió un error al desbloquear la mesa.');
    } finally {
        if (boton) boton.disabled = false;
    }
}

function abrirModalBloquearZona(zona = activeZone) {
    const { fecha, hora } = getActiveQueryParams();
    const horaCorta = hora ? hora.substring(0, 5) : getCurrentDateTime().timeShort;

    // Calculamos la capacidad total de la zona como valor sugerido
    const capacidadZona = tables
        .filter(t => t.zone === zona)
        .reduce((sum, t) => sum + Number(t.capacity || 0), 0);

    document.getElementById('modal_zona_slug').value = zona;
    document.getElementById('modal_zona_nombre_lbl').innerText = zona;
    document.getElementById('zona_nombre_reserva').value = '';
    document.getElementById('zona_comensales').value = capacidadZona || 1;
    document.getElementById('zona_fecha').value = fecha;
    document.getElementById('zona_hora_inicio').value = horaCorta;
    document.getElementById('zona_hora_fin').value = calcularHoraFin(horaCorta, 2);

    const descInput = document.getElementById('zona_descripcion');
    const contador = document.getElementById('zona_desc_contador');
    if (descInput) {
        descInput.value = '';
        descInput.oninput = () => {
            if (contador) contador.innerText = descInput.value.length.toLocaleString();
        };
    }
    if (contador) contador.innerText = '0';

    const modalEl = document.getElementById('modalBloquearZona');
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

async function confirmarBloqueoZona() {
    const zone = document.getElementById('modal_zona_slug').value;
    const name = document.getElementById('zona_nombre_reserva').value.trim();
    const comensales = parseInt(document.getElementById('zona_comensales').value, 10);
    const fecha = document.getElementById('zona_fecha').value;
    const horaInicio = document.getElementById('zona_hora_inicio').value;
    const horaFin = document.getElementById('zona_hora_fin').value;
    const descripcion = document.getElementById('zona_descripcion').value; // Preserva saltos de línea y espacios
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
        const response = await fetch('/bloquear_zona', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            },
            body: JSON.stringify({
                zone,
                name,
                comensales,
                reservation_date: fecha,
                reservation_time: horaInicio,
                reservation_out: horaFin,
                descripcion
            })
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || `Error HTTP: ${response.status}`);
        }

        const modalEl = document.getElementById('modalBloquearZona');
        bootstrap.Modal.getInstance(modalEl)?.hide();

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
        if (selectedTableIds.includes(id)) {
            selectedTableIds = selectedTableIds.filter(tid => tid !== id);
        } else {
            selectedTableIds.push(id);
        }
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
    const lblIdMesa = document.getElementById('id_mesa');
    if (lblIdMesa) lblIdMesa.innerText = '-';
    renderActiveView();
}

// ==========================================
// 7. PANEL DERECHO (DETALLE DE MESA / RESERVA)
// ==========================================
function updateStatusButtonsInSidebar(status, tieneReserva = false) {
    const btnDisponible = document.getElementById('status-btn-disponible');
    const btnOcupada = document.getElementById('status-btn-ocupada');
    const btnBloquear = document.getElementById('btn-bloquear-mesa');

    if (btnDisponible) {
        btnDisponible.disabled = tieneReserva;
        btnDisponible.className = status === 'disponible'
            ? 'btn btn-success text-white fw-bold w-100 btn-sm text-start p-2 d-flex align-items-center gap-2'
            : 'btn btn-outline-success w-100 btn-sm text-start p-2 d-flex align-items-center gap-2';
    }

    if (btnOcupada) {
        btnOcupada.disabled = tieneReserva;
        btnOcupada.className = status === 'ocupada'
            ? 'btn btn-danger text-white fw-bold w-100 btn-sm text-start p-2 d-flex align-items-center gap-2'
            : 'btn btn-outline-danger w-100 btn-sm text-start p-2 d-flex align-items-center gap-2';
    }

    if (btnBloquear) {
        btnBloquear.disabled = tieneReserva;
    }
}

function actualizarPanelDerecho() {
    const emptyState = document.getElementById('empty-state-sidebar');
    const editorForm = document.getElementById('editor-form-sidebar');
    const lblIdMesa = document.getElementById('id_mesa');
    const reservaContainer = document.getElementById('sidebar-reservation-list');
    const blockedCard = document.getElementById('sidebar-blocked-card');

    if (selectedTableIds.length === 0) {
        deselectTable();
        return;
    }

    emptyState?.classList.add('d-none');
    editorForm?.classList.remove('d-none');

    const selectedTables = tables.filter(t => selectedTableIds.includes(t.id));

    // Caso A: Múltiples mesas seleccionadas (Juntar mesas o Zona completa)
    if (selectedTables.length > 1) {
        const totalPax = selectedTables.reduce((acc, t) => acc + Number(t.capacity), 0);
        const nombres = selectedTables.map(t => t.number).join(' + ');

        if (lblIdMesa) lblIdMesa.innerText = `${nombres} (${totalPax} Pax)`;
        reservaContainer?.classList.add('d-none');
        blockedCard?.classList.add('d-none');
        updateStatusButtonsInSidebar('', true);
        return;
    }

    // Caso B: Una sola mesa seleccionada
    const table = selectedTables[0];
    if (!table) return;

    if (lblIdMesa) lblIdMesa.innerText = `${table.id}`;

    const btnBloquear = document.getElementById('btn-bloquear-mesa');
    if (btnBloquear) {
        btnBloquear.onclick = () => abrirModalBloquearMesa(table.id);
    }

    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = val;
    };

    if (table.reserva_info) {
        const r = table.reserva_info;
        const horaInicio = r.reservation_time ? r.reservation_time.substring(0, 5) : '--:--';
        const horaFin = r.reservation_out ? r.reservation_out.substring(0, 5) : '--:--';

        if (r.name === 'mesa_bloqueada') {
            reservaContainer?.classList.add('d-none');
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
            blockedCard?.classList.add('d-none');
            reservaContainer?.classList.remove('d-none');

            setText('reserva_cliente_name', r.name || 'Sin nombre');
            setText('reserva_id_lbl', `${r.id_reserva}`);
            setText('reserva_date_lbl', r.reservation_date);
            setText('reserva_horario_lbl', `${horaInicio} - ${horaFin}`);
            setText('reserva_pax_lbl', `Comensales: ${r.comensales} | Niños: ${r.ninos ?? 0}`);
            setText('reserva_servicio_lbl', r.service || 'General');
            setText('reserva_estado_atencion', r.state_atention || 'Pendiente');
        }
    } else {
        reservaContainer?.classList.add('d-none');
        blockedCard?.classList.add('d-none');
    }

    const tieneReserva = Boolean(table.reserva_info);
    updateStatusButtonsInSidebar(table.status, tieneReserva);
}

// ==========================================
// 8. ASIGNACIÓN Y GESTIÓN DE RESERVAS
// ==========================================
async function store_detalle_reserva(event, idReserva) {
    if (selectedTableIds.length === 0) {
        alert('Selecciona al menos una mesa (o una zona) antes de asignar la reserva.');
        return;
    }

    const mesasNoDisponibles = tables.filter(t =>
        selectedTableIds.includes(t.id) &&
        (t.status === 'ocupada' || t.status === 'bloqueada' || t.status === 'reservada')
    );

    if (mesasNoDisponibles.length > 0) {
        const nombres = mesasNoDisponibles.map(t => `${t.number} (${t.status})`).join(', ');
        alert(`No se puede asignar la reserva. Las siguientes mesas no están disponibles: ${nombres}`);
        return;
    }

    const boton = event.currentTarget;
    const tarjeta = boton.closest('.card');
    boton.disabled = true;

    const name = tarjeta.querySelector('.nombre_usuario').textContent.trim();
    const comensales = parseInt(tarjeta.querySelector('.comensales').textContent.trim(), 10) || 0;
    const service = tarjeta.querySelector('.service').textContent.trim();
    const ninos = parseInt(tarjeta.querySelector('.ninos').textContent.trim(), 10) || 0;
    const id_reserva = tarjeta.querySelector('.id_reserva').textContent.trim();
    const reservation_date = tarjeta.querySelector('.reservation_date').textContent.trim();
    const reservation_time = tarjeta.querySelector('.reservation_time').textContent.trim();
    const horaFinal = calcularHoraFin(reservation_time, 2);

    const payload = {
        id_mesas: selectedTableIds,
        id_mesa: selectedTableIds[0],
        zone: activeZone,
        name,
        comensales,
        service,
        ninos,
        id_reserva,
        reservation_date,
        reservation_time,
        reservation_out: horaFinal,
        state_atention: "Pendiente",
        state_mesa: "reservada",
        state_asignation: "asignado"
    };

    try {
        const response = await fetch('/guardar_detalle_reserva', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || `Error HTTP: ${response.status}`);
        }

        await updateMesasAsignacion(id_reserva);
        tarjeta.remove();
        setMultiSelectUI(false);
        deselectTable();
        await sincronizarDatos();
    } catch (error) {
        console.error('Error guardando el detalle de reserva:', error);
        alert(error.message || 'No se pudo asignar la reserva.');
        boton.disabled = false;
    }
}

async function updateMesasAsignacion(id) {
    const response = await fetch(`/update_mesas_asignacion/${id}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-CSRF-TOKEN': getCsrfToken()
        }
    });

    if (!response.ok) {
        throw new Error(`Error actualizando asignación: ${response.status}`);
    }

    const contentType = response.headers.get('content-type');
    return (contentType && contentType.includes('application/json'))
        ? await response.json()
        : await response.text();
}

async function eliminarDetalleReserva(id_reserva, boton = null) {
    if (boton) boton.disabled = true;

    try {
        const response = await fetch(`/destroy_detalle_reserva/${id_reserva}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'No se pudo eliminar el registro');
        }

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
    const reservaIdElement = document.getElementById('reserva_id_lbl');
    const botonAtendido = document.getElementById('btn-atendido');
    const reservaId = reservaIdElement?.textContent.trim();

    if (!reservaId || reservaId === '-') {
        alert('No hay una reserva seleccionada.');
        return;
    }

    if (botonAtendido) botonAtendido.disabled = true;

    try {
        const response = await fetch(`/mesas_atendido_state/${reservaId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'No se pudo dar por atendida la reserva');
        }

        await eliminarDetalleReserva(reservaId);
        alert(data.message || 'Reserva Atendida');
    } catch (error) {
        console.error('Error en mesas_atendido:', error);
        alert(error.message || 'Ocurrió un error de red o el servidor no respondió.');
    } finally {
        if (botonAtendido) botonAtendido.disabled = false;
    }
}

async function mesas_no_show() {
    const reservaIdElement = document.getElementById('reserva_id_lbl');
    const botonNoShow = document.getElementById('btn-no-show');
    const reservaId = reservaIdElement?.textContent.trim();

    if (!reservaId || reservaId === '-') {
        alert('No hay una reserva seleccionada.');
        return;
    }

    if (!confirm(`¿Confirmas marcar la reserva #${reservaId} como No Show y liberar la(s) mesa(s)?`)) {
        return;
    }

    if (botonNoShow) botonNoShow.disabled = true;

    try {
        const response = await fetch(`/admin_noshow_state/${reservaId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken()
            }
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'No se pudo marcar como No Show.');
        }

        await eliminarDetalleReserva(reservaId);
        alert(data.message || 'Reserva marcada como No Show.');
    } catch (error) {
        console.error('Error en mesas_no_show:', error);
        alert(error.message || 'Ocurrió un error al procesar No Show.');
    } finally {
        if (botonNoShow) botonNoShow.disabled = false;
    }
}

// ==========================================
// 9. RENDERIZADO DEL PLANO (CROQUIS CATEDRAL) Y LISTA
// ==========================================
function setZone(zoneName) {
    activeZone = zoneName;
    ZONAS_CATEDRAL.forEach(z => {
        const btn = document.getElementById(`zone-${z}`);
        if (btn) {
            btn.className = z === zoneName
                ? "btn btn-sm btn-dark active fw-semibold rounded-2 px-3"
                : "btn btn-sm text-secondary fw-semibold rounded-2 px-3";
        }
    });
    deselectTable();
    renderActiveView();
    updateDailyKPIs();
}

function switchView(viewName) {
    activeView = viewName;
    const mapBtn = document.getElementById('view-map-btn');
    const listBtn = document.getElementById('view-list-btn');
    const mapView = document.getElementById('view-map');
    const listView = document.getElementById('view-list');

    if (viewName === 'map') {
        if (mapBtn) mapBtn.className = "btn btn-amber btn-sm rounded-2";
        if (listBtn) listBtn.className = "btn btn-sm text-secondary rounded-2";
        mapView?.classList.remove('d-none');
        listView?.classList.add('d-none');
    } else {
        if (listBtn) listBtn.className = "btn btn-amber btn-sm rounded-2";
        if (mapBtn) mapBtn.className = "btn btn-sm text-secondary rounded-2";
        listView?.classList.remove('d-none');
        mapView?.classList.add('d-none');
    }
    renderActiveView();
}

function filterTables() {
    renderActiveView();
}

function renderActiveView() {
    if (activeView === 'map') {
        renderFloorplan();
    } else {
        renderTableList();
    }
}

function renderFloorplan() {
    const container = document.getElementById('interactive-map');
    if (!container) return;
    container.innerHTML = '';

    // Mostrar croquis estructural solo en Salón Catedral
    const mostrarCroquisSalon = activeZone === 'salon';
    ['visual-decor-bar-1', 'visual-decor-bar-2', 'visual-decor-bar-3', 'visual-decor-kitchen-2']
        .forEach(id => document.getElementById(id)?.classList.toggle('d-none', !mostrarCroquisSalon));

    const statusFilter = document.getElementById('filter-status')?.value || 'todos';
    let zoneTables = tables.filter(t => t.zone === activeZone);
    if (statusFilter !== 'todos') {
        zoneTables = zoneTables.filter(t => t.status === statusFilter);
    }

    zoneTables.forEach(table => {
        const tableEl = document.createElement('div');
        tableEl.id = `map-table-${table.id}`;
        tableEl.style.position = 'absolute';
        tableEl.style.cursor = 'grab';
        tableEl.className = `table-shadow transition-state d-flex flex-column align-items-center justify-content-center p-2 border border-2 user-select-none ${table.shape === 'round' ? 'rounded-circle' : 'rounded-4'} table-${table.status}`;

        if (selectedTableIds.includes(table.id)) {
            tableEl.classList.add('table-selected', 'border-warning', 'border-3');
        }

            if (table.shape === 'round') {
    tableEl.classList.add('rounded-circle');
} else if (table.shape === 'large') {
    tableEl.classList.add('rounded-pill');
} else {
    tableEl.classList.add('rounded-4');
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
        const reservaBadge = table.reserva_info
            ? `<div class="badge bg-dark bg-opacity-75 text-warning text-truncate mt-1" style="max-width: 95%; font-size: 10px;">${table.reserva_info.name === 'mesa_bloqueada' ? 'Bloqueada' : table.reserva_info.name}</div>`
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

        container.appendChild(tableEl);
    });
    
}

document.addEventListener('mousemove', (e) => {
    if (!draggingElement) return;
    const floorContainer = document.getElementById('floor-container');
    const tableEl = document.getElementById(`map-table-${draggingElement.id}`);
    if (!floorContainer || !tableEl) return;

    const containerRect = floorContainer.getBoundingClientRect();
    let newX = e.clientX - containerRect.left - dragOffset.x;
    let newY = e.clientY - containerRect.top - dragOffset.y;

    newX = Math.max(0, Math.min(newX, containerRect.width - tableEl.offsetWidth));
    newY = Math.max(0, Math.min(newY, containerRect.height - tableEl.offsetHeight));

    newX = Math.round(newX / 10) * 10;
    newY = Math.round(newY / 10) * 10;

    draggingElement.x = newX;
    draggingElement.y = newY;
    tableEl.style.left = `${newX}px`;
    tableEl.style.top = `${newY}px`;
});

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
    tbody.innerHTML = '';

    const statusFilter = document.getElementById('filter-status')?.value || 'todos';
    let filtered = tables.filter(t => t.zone === activeZone);
    if (statusFilter !== 'todos') {
        filtered = filtered.filter(t => t.status === statusFilter);
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-5 text-center text-secondary">No se encontraron mesas.</td></tr>`;
        return;
    }

    filtered.forEach(table => {
        const badgeMap = {
            disponible: '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 rounded-pill">Disponible</span>',
            ocupada: '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 rounded-pill">Ocupada</span>',
            reservada: '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 rounded-pill">Reservada</span>',
            bloqueada: '<span class="badge bg-secondary bg-opacity-10 text-secondary border border-secondary border-opacity-25 rounded-pill">Bloqueada</span>'
        };

        const tr = document.createElement('tr');
        tr.className = selectedTableIds.includes(table.id) ? "table-active text-white" : "";
        tr.style.cursor = "pointer";
        tr.onclick = () => selectTable(table.id);
        tr.innerHTML = `
            <td class="py-3 px-4 fw-bold text-white">${table.number}</td>
            <td class="py-3 px-4 text-capitalize">${table.zone}</td>
            <td class="py-3 px-4 fw-semibold">${table.capacity} pax</td>
            <td class="py-3 px-4 text-capitalize">${table.shape === 'round' ? 'Redonda' : 'Cuadrada'}</td>
            <td class="py-3 px-4">${badgeMap[table.status] || badgeMap.bloqueada}</td>
            <td class="py-3 px-4 text-end"><i class="fa-solid fa-chevron-right text-secondary"></i></td>
        `;
        tbody.appendChild(tr);
    });
}

// ==========================================
// 10. KPIS
// ==========================================
function updateDailyKPIs() {
    const zoneTables = tables.filter(t => t.zone === activeZone);

    const countDisponible = zoneTables.filter(t => t.status === 'disponible').length;
    const countOcupada = zoneTables.filter(t => t.status === 'ocupada').length;
    const countReservada = zoneTables.filter(t => t.status === 'reservada').length;
    const countBloqueada = zoneTables.filter(t => t.status === 'bloqueada').length;

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    setText('lbl-count-disponibles', countDisponible);
    setText('lbl-count-ocupadas', countOcupada);
    setText('lbl-count-reservadas', countReservada);
    setText('lbl-count-mantenimiento', countBloqueada);

    const totalSeats = zoneTables.reduce((sum, t) => sum + (t.status !== 'bloqueada' ? Number(t.capacity) : 0), 0);
    setText('lbl-total-seats', `${totalSeats} pax`);

    const operativas = zoneTables.filter(t => t.status !== 'bloqueada').length;
    const ocupadasOReservadas = countOcupada + countReservada;
    const rate = operativas > 0 ? Math.round((ocupadasOReservadas / operativas) * 100) : 0;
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
            if (horaFinInput && horaInput.value) {
                horaFinInput.value = calcularHoraFin(horaInput.value, 2);
            }
            if (isSearchMode) sincronizarDatos();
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
                const response = await fetch(`/update_mesas_quitar_asignacion/${reservaId}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': getCsrfToken()
                    }
                });

                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'No se pudo quitar la asignación');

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