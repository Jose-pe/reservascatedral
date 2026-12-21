<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Dashboard de Asignación de Mesas - Catedral</title>

    <!-- Bootstrap 5 CSS -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <!-- FontAwesome -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

    <style>
        body {
            font-family: 'Plus Jakarta Sans', sans-serif;
            background-color: #0b0f19;
            color: #f1f5f9;
        }

        .bg-dark-sidebar { background-color: #030712; }
        .bg-dark-main { background-color: #0b0f19; }
        .bg-dark-card { background-color: #111827; }
        .bg-dark-card-soft { background-color: rgba(17, 24, 39, 0.6); }
        .border-dark-custom { border-color: #1e293b !important; }
        .text-amber { color: #f59e0b; }
        .bg-amber { background-color: #f59e0b; color: #030712; }
        .btn-amber {
            background-color: #f59e0b;
            color: #030712;
            font-weight: 700;
            border: none;
        }
        .btn-amber:hover {
            background-color: #d97706;
            color: #030712;
        }

        .floorplan-grid {
            background-color: #111827;
            background-image:
                linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
            background-size: 20px 20px;
            position: relative;
        }

        .table-shadow {
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
        }

        .transition-state {
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }

        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #111827; }
        ::-webkit-scrollbar-thumb { background: #374151; border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: #4b5563; }

        /* Estados de Mesas */
        .table-disponible {
            background-color: rgba(6, 78, 59, 0.8);
            color: #6ee7b7;
            border-color: rgba(16, 185, 129, 0.5) !important;
        }
        .table-disponible:hover { background-color: #065f46; }

        .table-ocupada {
            background-color: rgba(136, 19, 55, 0.8);
            color: #fda4af;
            border-color: rgba(244, 63, 94, 0.5) !important;
        }
        .table-ocupada:hover { background-color: #9f1239; }

        .table-reservada {
            background-color: rgba(120, 53, 15, 0.8);
            color: #fde047;
            border-color: rgba(245, 158, 11, 0.5) !important;
        }
        .table-reservada:hover { background-color: #92400e; }

        .table-bloqueada,
        .table-mantenimiento {
            background-color: #1f2937;
            color: #9ca3af;
            border-color: #4b5563 !important;
            opacity: 0.85;
        }
        .table-bloqueada:hover,
        .table-mantenimiento:hover { background-color: #374151; }

        .table-selected {
            box-shadow: 0 0 0 4px #f59e0b !important;
            border-color: #f59e0b !important;
            transform: scale(1.05);
            z-index: 10;
        }

        .bg-input{
            background-color: #2e2c27 !important;
            color: #f1f5f9 !important;
            border-color: #74750b !important;
        }

        .bg-input:focus{
            background-color: #202147 !important;
            color: #f1f5f9 !important;
            border-color: #23465e !important;           
        }

        .bg-input:disabled{
            background-color: #414142 !important;
            color: #b8bcc0 !important;
            border-color: #2b5f81 !important; 

        }

        /* Estilo específico del croquis de Catedral */
        #map-table-8 {
            rotate: 90deg;
            flex-direction: row !important;
            writing-mode: horizontal-tb !important;
            text-orientation: upright !important;
            width: 160px !important;
            height: 95px !important;
        }
        #map-table-8 div {
            rotate: -90deg;
        }

        @media (max-width: 1625px) {
            body { zoom: 80% !important; }
        }
    </style>
</head>
<body class="vh-100 d-flex overflow-hidden">

    <!-- BARRA LATERAL IZQUIERDA: RESERVAS PENDIENTES -->
    <aside class="bg-dark-sidebar border-end border-dark-custom d-flex flex-column justify-content-start flex-shrink-0" style="width: 310px;">
        <div class="p-3 border-bottom border-dark-custom d-flex align-items-center gap-3">
            <div class="rounded-3 bg-amber d-flex align-items-center justify-content-center text-dark fw-bold shadow-sm" style="width: 40px; height: 40px; font-size: 1.2rem;">
                <i class="fa-solid fa-utensils"></i>
            </div> <!-- /Filtro de Estado y Cambio de Vista -->
            <div>
                <h1 class="h6 m-0 text-white fw-bold">Catedral</h1>
                <span class="text-amber fw-medium" style="font-size: 0.75rem;">Panel de Control</span>
            </div> <!-- /Filtro de Estado y Cambio de Vista -->
        </div>

        <div class="px-3 pt-3 pb-2 text-center">
            <h4 class="text-secondary fw-bold text-uppercase m-0 d-flex align-items-center justify-content-center gap-2" style="font-size: 0.7rem;">
                <i class="fa-solid fa-calendar text-amber"></i> Reservas para asignar mesa
            </h4>
        </div>

        <div class="px-2 pb-3 overflow-auto flex-grow-1" id="container-reservas">
            <!-- Tarjetas generadas dinámicamente -->
        </div>
    </aside>

    <!-- CONTENEDOR PRINCIPAL -->
    <main class="flex-grow-1 d-flex flex-column min-w-0 bg-dark-main">

        <!-- BARRA SUPERIOR (HEADER ESTILO OLIVO) -->
        <header class="border-bottom border-dark-custom px-4 d-flex align-items-center justify-content-between flex-shrink-0" style="height: 64px; background-color: rgba(17, 24, 39, 0.4);">
            <div class="d-flex align-items-center gap-3">
                <h2 class="h5 fw-bold text-white m-0">Gestor de Asignación de Mesas</h2>
                <span class="badge bg-opacity-10 bg-success text-success border border-success border-opacity-25 rounded-pill px-3 py-1 align-items-center gap-2 d-inline-flex">
                    <span class="spinner-grow spinner-grow-sm text-success" style="width: 6px; height: 6px;"></span>
                    Servicio Activo
                </span>
            </div>

            <!-- Controles de Búsqueda por Fecha y Hora -->
            <div class="d-flex align-items-center gap-3">
                <div class="form-check m-0">
                    <input class="form-check-input" type="checkbox" id="check-buscar">
                    <label class="form-check-label text-light fw-semibold small" for="check-buscar">
                        Buscar
                    </label>
                </div>

                <input type="date" class="form-control form-control-sm bg-input border-dark-custom text-white" id="reservation_date_control" name="reservation_date_control" style="width: 150px;" disabled>

                <select id="reservation_time_control" name="reservation_time_control" class="form-select form-select-sm bg-input border-dark-custom text-white" style="width: 120px;" aria-label=".form-select-sm" disabled>
                    <option value="11:00">11:00 AM</option>
                    <option value="11:30">11:30 AM</option>
                    <option value="12:00">12:00 PM</option>
                    <option value="12:30">12:30 PM</option>
                    <option value="13:00">01:00 PM</option>
                    <option value="13:30">01:30 PM</option>
                    <option value="14:00">02:00 PM</option>
                    <option value="14:30">02:30 PM</option>
                    <option value="15:00">03:00 PM</option>
                    <option value="15:30">03:30 PM</option>
                    <option value="16:00">04:00 PM</option>
                    <option value="16:30">04:30 PM</option>
                    <option value="17:00">05:00 PM</option>
                    <option value="17:30">05:30 PM</option>
                    <option value="18:00">06:00 PM</option>
                    <option value="18:30">06:30 PM</option>
                    <option value="19:00">07:00 PM</option>
                    <option value="19:30">07:30 PM</option>
                    <option value="20:00">08:00 PM</option>
                    <option value="20:30">08:30 PM</option>
                    <option value="21:00">09:00 PM</option>
                    <option value="21:30">09:30 PM</option>
                    <option value="22:00">10:00 PM</option>
                    <option value="22:30">10:30 PM</option>
                </select>

                <input type="time" id="reservation_time_end_control" name="reservation_time_end_control" hidden disabled>
            </div>
        </header>

        <!-- BARRA DE RELOJ EN TIEMPO REAL (ESTILO OLIVO) -->
        <section class="px-4 py-2 border-bottom border-dark-custom d-flex flex-wrap gap-3 align-items-center justify-content-end flex-shrink-0" style="background-color: rgba(17, 24, 39, 0.2);">
            <div class="fw-semibold text-white small" id="fecha_actual_label"></div>
            <input type="text" class="form-control form-control-sm text-center fw-bold bg-light text-dark" id="reservation_time_control_real_time" style="width: 135px;" readonly>
        </section>

        <!-- SUBPANEL DE ZONAS (CATEDRAL), ACCIONES GRUPALES Y FILTROS -->
        <section class="px-4 py-2 border-bottom border-dark-custom d-flex flex-wrap gap-3 align-items-center justify-content-between flex-shrink-0" style="background-color: rgba(17, 24, 39, 0.2);">
            <!-- Pestañas de Zonas de Catedral + Controles de Juntar / Bloquear Zona -->
            <div class="d-flex flex-wrap align-items-center gap-2">
                <div class="btn-group p-1 bg-dark-sidebar rounded-3 border border-dark-custom">
                    <button onclick="setZone('salon')" id="zone-salon" class="btn btn-sm btn-dark active fw-semibold rounded-2 px-3">
                        <i class="fa-solid fa-couch me-2"></i>Salón Catedral
                    </button>
                    <button onclick="setZone('terraza')" id="zone-terraza" class="btn btn-sm text-secondary fw-semibold rounded-2 px-3">
                        <i class="fa-solid fa-vihara me-2"></i>Terraza
                    </button>
                    <button onclick="setZone('cava')" id="zone-cava" class="btn btn-sm text-secondary fw-semibold rounded-2 px-3">
                        <i class="fa-solid fa-wine-bottle me-2"></i>Cava
                    </button>
                </div>

                <button id="btn-juntar-mesas" onclick="toggleMultiSelectMode()" class="btn btn-sm btn-outline-secondary rounded-2">
                    <i class="fa-solid fa-link me-1"></i> Juntar Mesas
                </button>
              {{--  <button onclick="seleccionarTodasZona()" class="btn btn-sm btn-outline-info rounded-2">
                    <i class="fa-solid fa-layer-group me-1"></i> Seleccionar Zona
                </button> --}}
                <button onclick="abrirModalBloquearZona()" class="btn btn-sm btn-outline-danger rounded-2">
                    <i class="fa-solid fa-ban me-1"></i> Bloquear Zona
                </button>
            </div>

            <!-- Filtro de Estado y Cambio de Vista -->
            <div class="d-flex align-items-center gap-2">
                <select id="filter-status" onchange="filterTables()" class="form-select form-select-sm bg-dark-sidebar border-dark-custom text-light rounded-3 shadow-none" style="width: auto;">
                    <option value="todos">Todos los estados</option>
                    <option value="disponible">Disponible</option>
                    <option value="ocupada">Ocupada</option>
                    <option value="reservada">Reservada</option>
                    <option value="bloqueada">Bloqueada</option>
                </select>

                <div class="btn-group p-1 bg-dark-sidebar rounded-3 border border-dark-custom">
                    <button onclick="switchView('map')" id="view-map-btn" class="btn btn-amber btn-sm rounded-2">
                        <i class="fa-solid fa-map"></i>
                    </button>
                    <button onclick="switchView('list')" id="view-list-btn" class="btn btn-sm text-secondary rounded-2">
                        <i class="fa-solid fa-list-ul"></i>
                    </button>
                </div>
            </div>
        </section>

        <!-- AREA DE CONTENIDO SPLIT: MAPA/LISTA + PANEL DERECHO -->
        <div class="flex-grow-1 d-flex min-vh-0 position-relative overflow-hidden">

            <!-- VISTA MAPA INTERACTIVO (CROQUIS INTACTO DE CATEDRAL) -->
            <div id="view-map" class="flex-grow-1 overflow-auto p-4 d-flex align-items-center justify-content-center floorplan-grid user-select-none position-relative">
                <div id="floor-container" class="bg-dark-card-soft rounded-4 border border-dark-custom position-relative overflow-hidden shadow-lg" style="width: 1150px; height: 550px;">

                    <!-- Decoración estructural exclusiva de Salón Catedral -->
                    <div id="visual-decor-bar-1" class="position-absolute top-0 bg-dark-sidebar border-bottom border-start border-dark-custom d-flex align-items-start justify-content-center rounded-bottom-start-3 text-secondary fw-bold" style="left: 0%; width: 350px; height: 100%; font-size: 12px; letter-spacing: 2px;">
                        <span class="mt-3">SALÓN PRINCIPAL</span>
                    </div>

                    <div id="visual-decor-bar-2" class="position-absolute top-0 bg-dark-sidebar border-bottom border-start border-dark-custom d-flex align-items-center justify-content-center rounded-bottom-start-3 text-secondary fw-bold" style="left: 43%; width: 180px; height: 50px; font-size: 9px; letter-spacing: 2px;">
                        <span>CATEDRAL</span>
                    </div>

                    <div id="visual-decor-bar-3" class="position-absolute bg-dark-sidebar border-bottom border-start border-dark-custom d-flex align-items-start justify-content-center rounded-bottom-start-3 text-secondary fw-bold" style="left: 70%; top: 0%; width: 350px; height: 100%; font-size: 9px; letter-spacing: 2px;">
                        <span class="mt-3">BALCÓN</span>
                    </div>

                    <div id="visual-decor-kitchen-2" class="position-absolute bg-dark-sidebar border-top border-start border-end border-dark-custom d-flex align-items-center justify-content-center rounded-top-3 text-secondary fw-bold" style="left: 30%; bottom: 0%; width: 41%; height: 55px; font-size: 12px; letter-spacing: 1px;">
                        BARRA
                    </div>

                    <!-- Contenedor de Mesas -->
                    <div id="interactive-map" class="position-absolute top-0 start-0 w-100 h-100"></div>
                </div>
            </div>

            <!-- VISTA EN TABLA/LISTA -->
            <div id="view-list" class="flex-grow-1 overflow-y-auto p-4 d-none">
                <div class="mx-auto bg-dark-card rounded-4 border border-dark-custom overflow-hidden shadow" style="max-width: 960px;">
                    <table class="table table-dark table-hover align-middle mb-0">
                        <thead class="bg-dark-sidebar border-bottom border-dark-custom text-secondary text-uppercase" style="font-size: 0.75rem;">
                            <tr>
                                <th class="py-3 px-4">Mesa</th>
                                <th class="py-3 px-4">Zona</th>
                                <th class="py-3 px-4">Capacidad</th>
                                <th class="py-3 px-4">Forma</th>
                                <th class="py-3 px-4">Estado Actual</th>
                                <th class="py-3 px-4 text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="list-tables-body" class="border-top-0 small"></tbody>
                    </table>
                </div>
            </div>

             <!-- PANEL LATERAL DERECHO (CONFIGURACIÓN Y RESERVA ASIGNADA) -->
            <aside class="bg-dark-sidebar border-start border-dark-custom d-flex flex-column justify-content-between flex-shrink-0 overflow-y-auto" style="width: 360px;">
                <div class="p-4">
                    <div class="d-flex align-items-center justify-content-between border-bottom border-dark-custom pb-3 mb-4">
                        <h3 class="fw-bold text-white h6 m-0">Configuración de Mesa</h3>
                        <span class="badge bg-dark border border-dark-custom text-amber">
                            MESA: <span id="id_mesa">-</span>
                        </span>
                    </div>

                    <!-- Estado vacío -->
                    <div id="empty-state-sidebar" class="py-5 text-center">
                        <div class="rounded-circle bg-dark-card d-flex align-items-center justify-content-center text-secondary mx-auto mb-3 border border-dark-custom" style="width: 60px; height: 60px;">
                            <i class="fa-solid fa-hand-pointer fs-4"></i>
                        </div>
                        <p class="small text-secondary px-4 m-0">
                            Selecciona una mesa en el plano para ver su reserva o editar su estado.<br>
                            <span class="text-amber mt-2 d-inline-block">Tip: Usa Ctrl + Clic o "Juntar Mesas" para selección múltiple.</span>
                        </p>
                    </div>

                    <!-- Panel Activo -->
                    <div id="editor-form-sidebar" class="d-none">
                        <!-- Estado Rápido y Bloqueo en BD -->
                        <div class="mb-4">
                            <label class="form-label text-secondary fw-bold text-uppercase" style="font-size: 0.65rem;">Acciones de Mesa</label>
                            <div class="row g-2 mb-2" id="status-button-group">
                                <div class="col-6">
                                    <button onclick="setTableStatus('disponible')" id="status-btn-disponible" class="btn btn-outline-secondary w-100 btn-sm text-start p-2 d-flex align-items-center gap-2">
                                        <span class="rounded-circle bg-success d-inline-block" style="width: 8px; height: 8px;"></span> Disponible
                                    </button>
                                </div>
                                <div class="col-6">
                                    <button onclick="setTableStatus('ocupada')" id="status-btn-ocupada" class="btn btn-outline-secondary w-100 btn-sm text-start p-2 d-flex align-items-center gap-2">
                                        <span class="rounded-circle bg-danger d-inline-block" style="width: 8px; height: 8px;"></span> Ocupada
                                    </button>
                                </div>
                                
                                <div class="col-6">
                                    <button id="btn-bloquear-mesa" class="btn btn-outline-secondary w-100 btn-sm text-start p-2 d-flex align-items-center gap-2">
                                        <i class="fa-solid fa-lock"></i> Bloquear Mesa
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Tarjeta de Reserva Asignada -->
                        <div class="border-top border-dark-custom pt-4">
                            <h4 class="text-secondary fw-bold text-uppercase mb-3 d-flex align-items-center gap-2" style="font-size: 0.75rem; letter-spacing: 0.05em;">
                                <i class="fa-solid fa-calendar text-warning"></i> Reserva Asignada
                            </h4>

                            <div class="card bg-dark text-light border-secondary shadow-lg rounded-4 p-3 mb-3 d-none" style="border-left: 4px solid #ffc107 !important;" id="sidebar-reservation-list">
                                <div class="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary border-opacity-50">
                                    <span class="text-info small fw-bold font-monospace">RESERVA #<span id="reserva_id_lbl">-</span></span>
                                    <span id="reserva_estado_atencion" class="badge bg-warning text-dark fw-bold px-2 py-1">Pendiente</span>
                                </div>
                                <h5 id="reserva_cliente_name" class="text-warning fw-bold mb-2 text-truncate">Nombre Cliente</h5>

                                <div class="bg-secondary bg-opacity-10 rounded-3 p-2 mb-3 d-flex flex-column gap-2 small text-light border border-secondary border-opacity-25">
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="fa-regular fa-calendar text-warning fa-fw"></i>
                                        <span id="reserva_date_lbl">YYYY-MM-DD</span>
                                    </div>
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="fa-regular fa-clock text-warning fa-fw"></i>
                                        <span id="reserva_horario_lbl">00:00 - 00:00</span>
                                    </div>
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="fa-solid fa-users text-warning fa-fw"></i>
                                        <span id="reserva_pax_lbl">Comensales: 0</span>
                                    </div>
                                </div>

                                <div class="mb-3 d-flex align-items-center justify-content-between">
                                    <span class="text-secondary" style="font-size: 0.75rem;">Servicio:</span>
                                    <span class="badge bg-secondary bg-opacity-25 text-warning border border-warning border-opacity-50 px-2 py-1 d-inline-flex align-items-center gap-1">
                                        <i class="fa-solid fa-utensils"></i>
                                        <span id="reserva_servicio_lbl">General</span>
                                    </span>
                                </div>
                                <hr class="border-secondary my-2 opacity-50">
                                
                                
                                
                                <div class="d-flex flex-column gap-2 mt-2">
                                    <button id="btn-ver-descripcion-zona" type="button" class="btn btn-outline-info btn-sm w-100 mb-2  d-flex align-items-center justify-content-center gap-2">
                                        <i class="fa-solid fa-file-lines"></i> Ver Descripción
                                    </button>
                                    <button id="btn-atendido" onclick="mesas_atendido()" type="button" class="btn btn-warning btn-sm py-2 text-dark fw-bold d-flex align-items-center justify-content-center gap-2 shadow-sm">
                                        <i class="fa-solid fa-square-check"></i> Marcar como Atendido
                                    </button>
                                    <div class="d-flex gap-2">
                                        <button id="btn-no-show" onclick="mesas_no_show()" type="button" class="btn btn-outline-danger btn-sm w-50 py-2 d-flex align-items-center justify-content-center gap-1" style="font-size: 0.75rem;">
                                            <i class="fa-solid fa-user-slash"></i> No Show
                                        </button>
                                        <button id="btn-quitar-asignacion" type="button" class="btn btn-outline-danger btn-sm w-50 py-2 d-flex align-items-center justify-content-center gap-1" style="font-size: 0.75rem;">
                                            <i class="fa-solid fa-rotate-left"></i> Desasignar
                                        </button>
                                    </div>
                                </div>
                            </div>

                         
                        </div>


                                                <!-- Tarjeta exclusiva cuando name === 'mesa_bloqueada' -->
                        <div class="card bg-dark text-light border-secondary shadow-lg rounded-4 p-3 mb-3 d-none" style="border-left: 4px solid #6c757d !important;" id="sidebar-blocked-card">
                            <div class="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary border-opacity-50">
                                <span class="text-secondary small fw-bold font-monospace">
                                    <i class="fa-solid fa-lock me-1"></i> BLOQUEO ACTIVO
                                </span>
                                <span class="badge bg-secondary text-white fw-bold px-2 py-1">Bloqueada</span>
                            </div>

                            <h5 class="text-white fw-bold mb-2">Mesa Bloqueada</h5>

                            <div class="bg-secondary bg-opacity-10 rounded-3 p-2 mb-3 d-flex flex-column gap-2 small text-light border border-secondary border-opacity-25">
                                <div class="d-flex align-items-center gap-2">
                                    <i class="fa-regular fa-calendar text-secondary fa-fw"></i>
                                    <span id="bloqueo_card_date">YYYY-MM-DD</span>
                                </div>
                                <div class="d-flex align-items-center gap-2">
                                    <i class="fa-regular fa-clock text-secondary fa-fw"></i>
                                    <span id="bloqueo_card_horario">00:00 - 00:00</span>
                                </div>
                                <div class="d-flex align-items-center gap-2">
                                    <i class="fa-solid fa-users text-secondary fa-fw"></i>
                                    <span id="bloqueo_card_pax">Comensales: 1</span>
                                </div>
                            </div>

                            <button id="btn-desasignar-bloqueo" type="button" class="btn btn-outline-warning btn-sm py-2 fw-bold w-100 d-flex align-items-center justify-content-center gap-2">
                                <i class="fa-solid fa-unlock"></i> Desbloquear Mesa
                            </button>
                        </div>

                        <!-- Tarjeta exclusiva cuando state_atention === 'ZONA BLOQUEADA' -->
<div class="card bg-dark text-light border-danger shadow-lg rounded-4 p-3 mb-3 d-none" style="border-left: 4px solid #dc3545 !important;" id="sidebar-zone-blocked-card">
    <div class="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary border-opacity-50">
        <span class="text-danger small fw-bold font-monospace">
            <i class="fa-solid fa-ban me-1"></i> ZONA BLOQUEADA
        </span>
        <span class="badge bg-danger text-white fw-bold px-2 py-1">Bloqueo de Zona</span>
    </div>

    <!-- Nombre -->
    <h5 id="zona_card_name" class="text-warning fw-bold mb-2 text-truncate">Nombre de la Reserva</h5>

    <!-- Detalles: Fecha, Hora Inicio y Hora Fin -->
    <div class="bg-secondary bg-opacity-10 rounded-3 p-2 mb-3 d-flex flex-column gap-2 small text-light border border-secondary border-opacity-25">
        <div class="d-flex align-items-center gap-2">
            <i class="fa-regular fa-calendar text-danger fa-fw"></i>
            <span id="zona_card_date">YYYY-MM-DD</span>
        </div>
        <div class="d-flex align-items-center gap-2">
            <i class="fa-regular fa-clock text-danger fa-fw"></i>
            <span><strong id="zona_card_time_in">00:00</strong> — <strong id="zona_card_time_out">00:00</strong></span>
        </div>
    </div>

    <!-- Service -->
    <div class="mb-3 d-flex align-items-center justify-content-between">
        <span class="text-secondary" style="font-size: 0.75rem;">Servicio:</span>
        <span class="badge bg-danger bg-opacity-25 text-light border border-danger border-opacity-50 px-2 py-1 d-inline-flex align-items-center gap-1">
            <i class="fa-solid fa-table"></i>
            <span id="zona_card_service">Zona Bloqueada</span>
        </span>
    </div>

    <!-- Botón para ver la descripción en el modal -->
    <button id="btn-ver-descripcion-zona" type="button" class="btn btn-outline-info btn-sm w-100 mb-2 d-none d-flex align-items-center justify-content-center gap-2">
        <i class="fa-solid fa-file-lines"></i> Ver Descripción
    </button>
  <hr class="border-secondary my-2 opacity-50">

    <!-- Acciones del bloqueo de zona -->
    <div class="d-flex flex-column gap-2 mt-2">
        <button id="btn-atendido-zona"  type="button"  class="btn btn-warning btn-sm py-2 text-dark fw-bold d-flex align-items-center justify-content-center gap-2 shadow-sm">
            <i class="fa-solid fa-square-check"></i> Marcar como Atendido
        </button>

        <div class="d-flex gap-2">
            <button id="btn-no-show-zona"  type="button" class="btn btn-outline-danger btn-sm w-50 py-2 d-flex align-items-center justify-content-center gap-1" style="font-size: 0.75rem;">
                <i class="fa-solid fa-user-slash"></i> No Show
            </button>
            <button id="btn-desasignar-zona" type="button" class="btn btn-outline-secondary btn-sm w-50 py-2 d-flex align-items-center justify-content-center gap-1" style="font-size: 0.75rem;">
                <i class="fa-solid fa-unlock"></i> Quitar
            </button>
        </div>
    </div>
        </div>

                    </div>
                </div>
            </aside>
        </div>


                    <!-- MODAL BLOQUEAR ZONA CON RESERVA -->
            <div class="modal fade" id="modalBloquearZona" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                    <div class="modal-content bg-dark text-light border border-secondary rounded-4 shadow-lg">
                        <div class="modal-header border-bottom border-secondary border-opacity-50">
                            <h5 class="modal-title fw-bold text-danger">
                                <i class="fa-solid fa-ban me-2"></i>Bloquear Zona: <span id="modal_zona_nombre_lbl" class="text-warning text-uppercase"></span>
                            </h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                        </div>

                        <div class="modal-body">
                            <input type="hidden" id="modal_zona_slug">
                            <div class="mb-3">
                            <label for="zona_select_reserva" class="form-label small text-warning fw-bold text-uppercase">
                                <i class="fa-solid fa-list-check me-1"></i> Asociar a una Reserva
                            </label>
                            <select id="zona_select_reserva" class="form-select bg-dark-card border-dark-custom text-white">
                               
                            </select>
                        </div>
                            <div class="row g-3 mb-3">
                                <div class="col-md-8">
                                    <label for="zona_nombre_reserva" class="form-label small text-secondary fw-bold text-uppercase">Nombre de la persona (Reserva)</label>
                                    <input disabled type="text" id="zona_nombre_reserva" class="form-control bg-dark-card border-dark-custom text-white" placeholder="Ej. Evento Corporativo / Juan Pérez" required>
                                </div>
                                <div class="col-md-4">
                                    <label for="zona_comensales" class="form-label small text-secondary fw-bold text-uppercase">N° Comensales</label>
                                    <input disabled type="number" id="zona_comensales" class="form-control bg-dark-card border-dark-custom text-white" min="1" value="10" required>
                                </div>
                            </div>

                            <div class="row g-3 mb-3">
                                <div class="col-md-4">
                                    <label for="zona_fecha" class="form-label small text-secondary fw-bold text-uppercase">Fecha de Reserva</label>
                                    <input disabled type="date" id="zona_fecha" class="form-control bg-dark-card border-dark-custom text-white" required>
                                </div>
                                <div class="col-md-4">
                                    <label for="zona_hora_inicio" class="form-label small text-secondary fw-bold text-uppercase">Hora Inicio</label>
                                    <input disabled type="time"  id="zona_hora_inicio" class="form-control bg-dark-card border-dark-custom text-white" required>
                                </div>
                                <div class="col-md-4">
                                    <label for="zona_hora_fin" class="form-label small text-secondary fw-bold text-uppercase">Hora Fin</label>
                                    <input type="time" id="zona_hora_fin" class="form-control bg-dark-card border-dark-custom text-white" required>
                                </div>
                            </div>

                            <div class="mb-2">
                                <div class="d-flex justify-content-between align-items-center mb-1">
                                    <label for="zona_descripcion" class="form-label small text-secondary fw-bold text-uppercase m-0">Descripción / Detalles del Evento</label>
                                    <small class="text-secondary"><span id="zona_desc_contador">0</span> / 20,000 caracteres</small>
                                </div>
                                <textarea id="zona_descripcion" rows="8" maxlength="20000"
                                    class="form-control bg-dark-card border-dark-custom text-white font-monospace"
                                    style="white-space: pre-wrap; resize: vertical;"
                                    placeholder="Escribe aquí el menú acordado, distribución, requerimientos especiales, etc. Se conservarán todos los saltos de línea y espacios..."></textarea>
                            </div>
                        </div>

                        <div class="modal-footer border-top border-secondary border-opacity-50">
                            <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" id="btn-confirmar-bloqueo-zona" onclick="confirmarBloqueoZona()" class="btn btn-danger btn-sm fw-bold px-4">
                                <i class="fa-solid fa-lock me-1"></i> Confirmar Bloqueo de Zona
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- MODAL VER DESCRIPCIÓN DE RESERVA / ZONA -->
            <div class="modal fade" id="modalVerDescripcion" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                    <div class="modal-content bg-dark text-light border border-secondary rounded-4 shadow-lg">
                        <div class="modal-header border-bottom border-secondary border-opacity-50">
                            <h5 class="modal-title fw-bold text-warning">
                                <i class="fa-solid fa-file-lines me-2"></i>
                                Descripción — <span id="modal_desc_titulo" class="text-white"></span>
                            </h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                        </div>

                        <div class="modal-body">
                            <div id="modal_desc_contenido"
                                class="bg-dark-card p-3 rounded-3 border border-dark-custom text-light small"
                                style="white-space: pre-wrap; word-break: break-word; line-height: 1.6;">
                            </div>
                        </div>

                        <div class="modal-footer border-top border-secondary border-opacity-50">
                            <button type="button" class="btn btn-outline-secondary btn-sm px-4" data-bs-dismiss="modal">Cerrar</button>
                        </div>
                    </div>
                </div>
            </div>

                    <!-- MODAL BLOQUEAR MESA POR RANGO DE HORAS -->
            <div class="modal fade" id="modalBloquearMesa" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content bg-dark text-light border border-secondary rounded-4 shadow-lg">
                        <div class="modal-header border-bottom border-secondary border-opacity-50">
                            <h5 class="modal-title fw-bold text-warning">
                                <i class="fa-solid fa-lock me-2"></i>Bloquear Mesa <span id="modal_bloqueo_mesa_lbl"></span>
                            </h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                        </div>

                        <div class="modal-body">
                            <input type="hidden" id="modal_bloqueo_mesa_id">

                            <div class="mb-3">
                                <label for="bloqueo_fecha" class="form-label small text-secondary fw-bold text-uppercase">Fecha</label>
                                <input type="date" id="bloqueo_fecha" class="form-control bg-dark-card border-dark-custom text-white" required>
                            </div>

                            <div class="row g-3">
                                <div class="col-6">
                                    <label for="bloqueo_hora_inicio" class="form-label small text-secondary fw-bold text-uppercase">Hora Inicio</label>
                                    <input type="time" id="bloqueo_hora_inicio" class="form-control bg-dark-card border-dark-custom text-white" required>
                                </div>
                                <div class="col-6">
                                    <label for="bloqueo_hora_fin" class="form-label small text-secondary fw-bold text-uppercase">Hora Fin</label>
                                    <input type="time" id="bloqueo_hora_fin" class="form-control bg-dark-card border-dark-custom text-white" required>
                                </div>
                            </div>
                            <div class="mt-3">
                                <label for="bloqueo_comensales" class="form-label small text-secondary fw-bold text-uppercase">Número de Comensales</label>
                                <input type="number" id="bloqueo_comensales" class="form-control bg-dark-card border-dark-custom text-white" min="1" value="1" required>
                            </div>
                        </div>

                        <div class="modal-footer border-top border-secondary border-opacity-50">
                            <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" id="btn-confirmar-bloqueo" onclick="confirmarBloqueoMesa()" class="btn btn-warning btn-sm fw-bold text-dark">
                                <i class="fa-solid fa-check me-1"></i> Confirmar Bloqueo
                            </button>
                        </div>
                    </div>
                </div>
            </div>
      

        <!-- FOOTER KPIS -->
        <footer class="border-top border-dark-custom px-4 d-flex align-items-center justify-content-between flex-shrink-0 bg-dark-sidebar" style="height: 56px; font-size: 0.75rem;">
            <div class="d-flex align-items-center gap-4">
                <div class="d-flex align-items-center gap-2">
                    <span class="rounded-circle bg-success d-inline-block" style="width: 8px; height: 8px;"></span>
                    <span class="text-secondary">Disponible (<span id="lbl-count-disponibles">0</span>)</span>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <span class="rounded-circle bg-danger d-inline-block" style="width: 8px; height: 8px;"></span>
                    <span class="text-secondary">Ocupada (<span id="lbl-count-ocupadas">0</span>)</span>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <span class="rounded-circle bg-warning d-inline-block" style="width: 8px; height: 8px;"></span>
                    <span class="text-secondary">Reservada (<span id="lbl-count-reservadas">0</span>)</span>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <span class="rounded-circle bg-secondary d-inline-block" style="width: 8px; height: 8px;"></span>
                    <span class="text-secondary">Bloqueada (<span id="lbl-count-mantenimiento">0</span>)</span>
                </div>
            </div>

            <div class="d-flex gap-4 align-items-center">
                <div>
                    <span class="text-secondary text-uppercase">Capacidad Total:</span>
                    <span class="text-white fw-bold ms-1" id="lbl-total-seats">0 pax</span>
                </div>
                <div>
                    <span class="text-secondary text-uppercase">Ocupación:</span>
                    <span class="text-amber fw-bold ms-1" id="lbl-occupancy-rate">0%</span>
                </div>
            </div>
        </footer>
    </main>  

    

    <!-- Bootstrap 5 JS Bundle -->
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="/js/js-mesas/mesas_v3_1.js"></script>

    <script>
            const inputFecha = document.getElementById('bloqueo_fecha');
            const reserva_fecha = document.getElementById('reservation_date_control');
            const zona_fecha = document.getElementById('zona_fecha');
            const hoy = new Date();
            const yyyy = hoy.getFullYear();
            const mm = String(hoy.getMonth() + 1).padStart(2, '0');
            const dd = String(hoy.getDate()).padStart(2, '0');
            reserva_fecha.min = `${yyyy}-${mm}-${dd}`;
            inputFecha.min = `${yyyy}-${mm}-${dd}`;
            zona_fecha.min = `${yyyy}-${mm}-${dd}`;
</script>
</body>
</html>