<?php

use App\Http\Controllers\WestroopsController;
use Illuminate\Support\Facades\Route;

Route::get('/activities', [WestroopsController::class, 'activities']);
Route::get('/roster', [WestroopsController::class, 'roster']);
Route::get('/roster/photo/{id}', [WestroopsController::class, 'photo'])
    ->where('id', WestroopsController::MEMBER_ID);
Route::post('/census/begin', [WestroopsController::class, 'beginCensus']);
Route::post('/census/submit', [WestroopsController::class, 'submitCensus']);
Route::post('/content', [WestroopsController::class, 'content']);
