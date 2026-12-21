<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Reserva;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        

       /* User::create([
            'name' => 'Admin_Reservas',
            'email' => 'admin@catedral.com',
            'role' => 'admin',
            'password' => Hash::make('pass-catedral-01'),
        ]);

          User::create([
            'name' => 'Reservas_General',
            'email' => 'reservas@campanayoc.com',
            'role' => 'admin',
            'password' => Hash::make('reservas-campanayoc-081'),
        ]);

         User::create([
            'name' => 'Comercial_General',
            'email' => 'comercial@campanayoc.com',
            'role' => 'admin',
            'password' => Hash::make('comercial-campanayoc-079'),
        ]);

          User::create([
            'name' => 'Soporte Tecnico',
            'email' => 'soporte@campanayoc.com',
            'role' => 'admin',
            'password' => Hash::make('soporte-campanayoc-666999'),
        ]);*/

       /*User::create([
            'name' => 'Marketing_General',
            'email' => 'marketing@campanayoc.com',
            'role' => 'admin',
            'password' => Hash::make('marketing-campanayoc-081'),
        ]);*/
        
         Reserva::create([
            'name' =>'mesa_bloqueada',
            'email' =>'mesa_bloqueada@emial.com',
            'phone' =>'666666666',        
            'guests' =>'666',
            'reservation_date' =>'12/15/2026',
            'reservation_time' =>'11:00',
            'service' => 'Almuerzo',
            'food_restrictions' =>0,
            'food_description' => 'np',
            'kids_under_12' => 0,
            'kids_count' => 0,
            'special_time' => 'No',
            'label ' =>'Reserva web',
            'pay_state' =>'No Aplica',
            'state' =>'disponible',
            'observation' =>'no tiene',
            'id_admin' =>'admin@olivo@gmail',
            'state_asignation' =>'asignado',   
        ]);



    }
}
