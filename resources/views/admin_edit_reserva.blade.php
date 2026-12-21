<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
   <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>Panel Administrador - Editar Reservas </title>
    <link rel="icon" type="/image/png" href="img/favicon.ico">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.0.1/css/all.min.css" />
  <link rel="stylesheet" href="/css/admin_edit.css"/>
  <style>

  .datatype-letra {
  font-family: "Datatype", monospace;
  font-optical-sizing: auto;
  font-weight: <800>;
  font-style: bold;
  font-variation-settings:
    "wdth" 100;
}
    body { 
      background-color: #d6d6d6 !important; 
      color: rgb(31, 8, 8) !important;

      max-width: 100% !important;

      
      
      letter-spacing: 0.03rem !important; 
    
    }
    .sidebar { height: 20vh; background: #361a0d; color: white; }
    .sidebar a { color: #ccc; text-decoration: none; display: inline-block; padding: 12px 20px; cursor:pointer; }
    .sidebar a:hover, .sidebar a.active { background: #753a18; color: #f0f0f0; }
    .card { border-radius: 15px; }
    .section { display:none; }
    .section.active { display:block; }
    td{
      text-align: center !important;
    }
      th{
      text-align: center !important;
      color: rgb(73, 35, 28) !important;
      font-size: 1rem !important;
      font-weight: bolder !important; 
    }

    h5{
        font-size: 2.4rem;!important;
    }

    h5{
        font-size: 2.4rem;!important;
    }
    .card{
      background-color: #e9e9e9 !important;
      color: white !important;
    }

    .card-header{
      background-color: #e6e6e6 !important;
      color: rgb(64, 46, 11) !important;

    }
    .text-muted{
        color: #2b2929 !important;
    }
  </style>
</head>
<body>

<div class="container-fluid">
     <div class="row">
    <!-- Sidebar -->
    <div class="col-12 p-0 sidebar">
      <h4 class="text-center py-4">🍽 Admin</h4>
      <a href="{{ route('admin_dashboard') }}"><i class="fa-solid fa-gauge-high fa-lg" style="color: rgb(255, 255, 255);"></i> Dashboard</a>
        <a  href="{{route('admin_reclamos_index')}}"><i class="fa-brands fa-leanpub fa-lg" style="color: rgb(255, 255, 255);"></i> Quejas y Reclamos </a>
         <a  href="{{route('admin_estadisticas_reservas')}}"><i class="fa-solid fa-chart-simple fa-lg" style="color: rgb(255, 255, 255);"></i> Estadisticas </a>
      <a href="{{ route('admin_filtros') }}"><i class="fa-solid fa-filter fa-lg" style="color: rgb(255, 255, 255);"></i> Más filtros</a>
      {{-- <a onclick="showSection('mesas')"><i class="bi bi-table"></i> Mesas</a>
     <a onclick="showSection('horarios')"><i class="bi bi-clock"></i> Horarios</a>--}}
    </div>
    </div>
</div>

<div class="container py-5">
    <div class="row justify-content-center">
        <div class="col-md-8 col-lg-6">
            
            {{-- Tarjeta Principal --}}
            <div class="card border-0 shadow-sm" style="border-radius: 12px;">
                <div class="card-header bg-white border-bottom-0 pt-4 pb-0 px-4">
                    <h4 class="fw-bold text-dark mb-0">Editar Reserva #{{ $reserva->id }}</h4>
                    <p class="text-muted small mt-1">Actualiza los datos del cliente y los detalles del servicio.</p>
                </div>

                <div class="card-body p-4">
                    {{-- Formulario apuntando a la ruta update con el método PUT --}}
                    <form  id="miFormulario" onsubmit="procesarFormulario(event)" action="{{ route('admin_update_reserva', $reserva->id) }}" method="POST">
                        @csrf
                        @method('PUT')

                        {{-- Cliente --}}
                        <div class="mb-3">
                            <label for="name" class="form-label text-muted fw-semibold mb-1">Cliente</label>
                            <input type="text" disabled class="form-control form-control-modern @error('name') is-invalid @enderror" id="name" name="name" value="{{ old('name', $reserva->name) }}" required>
                            @error('name') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- E-mail --}}
                        <div class="mb-3">
                            <label for="email" class="form-label text-muted fw-semibold mb-1">E-mail</label>
                            <input type="email" class="form-control form-control-modern @error('email') is-invalid @enderror" id="email" name="email" value="{{ old('email', $reserva->email) }}">
                            @error('email') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Teléfono --}}
                        <div class="mb-3">
                            <label for="telefono" class="form-label text-muted fw-semibold mb-1">Teléfono</label>
                            <input type="tel" class="form-control form-control-modern @error('telefono') is-invalid @enderror" id="phone" name="phone" value="{{ old('phone', $reserva->phone) }}">
                            @error('phone') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Personas --}}
                        <div class="mb-3">
                            <label for="personas" class="form-label text-muted fw-semibold mb-1">Personas</label>
                            <input type="number" class="form-control form-control-modern @error('guests') is-invalid @enderror" id="guests" name="guests" value="{{ old('guests', $reserva->guests) }}" required min="1">
                            @error('guests') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Fecha y Hora --}}
                        <div class="row g-3 mb-3">
                            <div class="col-md-6">
                                <label for="fecha" class="form-label text-muted fw-semibold mb-1">Fecha</label>
                                <div class="input-group">
                                    <input type="date" class="form-control form-control-modern @error('reservation_date') is-invalid @enderror" id="reservation_date" name="reservation_date" value="{{ old('reservation_date', $reserva->reservation_date ? \Carbon\Carbon::parse($reserva->reservation_date)->format('Y-m-d') : '') }}" required>
                                </div>
                                @error('reservation_date') <div class="invalid-feedback d-block">{{ $message }}</div> @enderror
                            </div>
                            <div class="col-md-6">
                                <label for="hora" class="form-label text-muted fw-semibold mb-1">Hora</label>
                                <div class="input-group">
                                    <input type="time" min="11:00" max="22:30" class="form-control form-control-modern @error('reservation_time') is-invalid @enderror" id="reservation_time" name="reservation_time" value="{{ old('reservation_time', $reserva->reservation_time ? \Carbon\Carbon::parse($reserva->reservation_time)->format('H:i') : '') }}" required>
                                </div>
                                @error('reservation_time') <div class="invalid-feedback d-block">{{ $message }}</div> @enderror
                            </div>
                        </div>

                       
                        <div class="mb-3">
                            <label for="service" class="form-label text-muted fw-semibold mb-1">Seleccione el servicio</label>
                            <select class="form-select form-select-modern @error('service') is-invalid @enderror" id="service" name="service" required>
                               
                                    <option value="{{ $reserva->service }}" {{ old('service', $reserva->service) ==  $reserva->service ? 'selected' : '' }}>
                                        {{ $reserva->service }}
                                    <option value="Almuerzo">Almuerzo</option>
                                    <option value="Cena">Cena</option>     
                               
                            </select>
                            @error('service') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Restricciones alimentarias --}}
                        <div class="mb-3">
                            <label for="food_restricciones" class="form-label text-muted fw-semibold mb-1">Restricciones alimentarias</label>
                            <textarea class="form-control form-control-modern @error('food_description') is-invalid @enderror" id="food_description" name="food_description" rows="2">{{ old('food_description', $reserva->food_description) }}</textarea>
                            @error('food_description') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Niños menores de 12 años --}}
                        <div class="mb-3">
                            <label for="kids_count" class="form-label text-muted fw-semibold mb-1">Niños menores de 12 años</label>
                            <input type="number" class="form-control form-control-modern @error('kids_count') is-invalid @enderror" id="kids_count" name="kids_count" value="{{ old('kids_count', $reserva->kids_count) }}" min="0">
                            @error('kids_count') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        {{-- Ocacion Especial --}}
                        <div class="mb-3">
                            <label for="special_time" class="form-label text-muted fw-semibold mb-1">Ocasión especial</label>
                            <input type="text" class="form-control form-control-modern @error('special_time') is-invalid @enderror" id="special_time" name="special_time" value="{{ old('special_time', $reserva->special_time) }}">
                            @error('special_time') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                         {{-- Estado de pago --}}    
                        <div class="mb-3">
                            <label for="pay_state" class="form-label text-muted fw-semibold mb-1">Seleccione el estado del pago</label>
                            <select class="form-select form-select-modern @error('label') is-invalid @enderror" id="pay_state" name="pay_state">
                                                               
                                    <option value="{{ $reserva->pay_state }}" {{ old('pay_state', $reserva->pay_state) == $reserva->pay_state ? 'selected' : '' }}>
                                        {{ $reserva->pay_state }}
                                    </option>
                                    <option value="PAGO">PAGO</option>
                                    <option value="IMPAGO">IMPAGO</option>                                       
                            </select>
                            @error('pay_state') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Etiqueta --}}
                        <div class="mb-3">
                            <label for="etiqueta_id" class="form-label text-muted fw-semibold mb-1">Seleccione la etiqueta</label>
                            <select class="form-select form-select-modern @error('label') is-invalid @enderror" id="label" name="label">
                                                               
                                    <option value="{{ $reserva->label }}" {{ old('label', $reserva->label) == $reserva->label ? 'selected' : '' }}>
                                        {{ $reserva->label }}
                                    </option>
                                    <option value="FITS">FITS</option>
                                    <option value="Grupo de agencias">Grupo de agencias</option>
                                    <option value="Grupo de guias">Grupo de guias</option>
                                    <option value="Invitación">Invitación</option>        
                                    <option value="Servicio Regular">Servicio Regular</option>     
                                    <option value="Menú Catedral">Menú Catedral</option>
                                    <option value="Menú Premium">Menú Premium</option>        
                            </select>
                            @error('label') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Estado --}}
                        <div class="mb-4">
                            <label for="state" class="form-label text-muted fw-semibold mb-1">Seleccione el estado de la reserva</label>
                            <select class="form-select form-select-modern @error('state') is-invalid @enderror" id="state" name="state" required>
                              
                                    <option value="{{ $reserva->state }}" {{ old('state', $reserva->state) == $reserva->state ? 'selected' : '' }}>
                                        {{ $reserva->state }}
                                    </option>
                                     <option value="Pendiente">Pendiente</option>
                                     <option value="Confirmado">Confirmado</option>  
                               
                            </select>
                            @error('state') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                         {{-- Obsercaciones --}}
                        <div class="mb-3">
                            <label for="observation" class="form-label text-muted fw-semibold mb-1">Observaciones</label>
                            <textarea type="text" rows="15"  class="form-control form-control-modern @error('observation') is-invalid @enderror" id="observation" name="observation" value="{{ old('observation', $reserva->observation) }}">{{$reserva->observation}}</textarea>
                            @error('observation') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>

                        {{-- Botones de acción --}}
                        <div class="d-flex justify-content-end gap-2 pt-3 border-top">
                            <button type="submit" id="btnGuardarForm" class="btn btn-modern-primary text-white px-4 fw-semibold">Guardar Cambios</button>
                        </div>
                    </form>
                </div>
            </div>
            
        </div>
    </div>
</div>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script>
     const hoy = new Date();
  
  // 2. La formateamos como AAAA-MM-DD
  const anio = hoy.getFullYear();
  // El mes empieza en 0 (enero), por lo que sumamos 1 y aseguramos dos dígitos
  const mes = String(hoy.getMonth() + 1).padStart(2, '0'); 
  const dia = String(hoy.getDate()).padStart(2, '0');
  
  const fechaMinima = `${anio}-${mes}-${dia}`;
  
  // 3. Le asignamos ese valor al atributo 'min' del input
  document.getElementById('reservation_date').min = fechaMinima;


function procesarFormulario(event) {
    // Evitamos que la página se recargue inmediatamente (si vas a usar AJAX/Fetch)
    // event.preventDefault(); 
    
    const boton = document.getElementById('btnGuardarForm');
    boton.disabled = true;
    boton.innerText = "Procesando...";
  }
</script>
</body>
</html>


