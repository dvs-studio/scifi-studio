/* Initial catalogue copied from the preserved GitHub original. */
window.STUDIO_DATABASE_SEED = {
  "components": [
    {
      "id": "mcu_qfp64",
      "name": "STM32 Cortex-M4 (QFP-64)",
      "category": "ICs & Processors",
      "footprint": {
        "width": 12,
        "height": 12
      },
      "bodySize": {
        "width": 10,
        "height": 10
      },
      "pinCount": 64,
      "pitch": 0.5,
      "packageType": "QFP",
      "color": "#1e2430",
      "pinColor": "#e2e8f0",
      "blenderAsset": {
        "model": "assets/components/mcu_qfp64.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "64-Pin Quad Flat Package microcontroller with 0.5mm lead pitch."
    },
    {
      "id": "bga_neural_core",
      "name": "NPU-8000 Neural Processor (BGA-144)",
      "category": "ICs & Processors",
      "footprint": {
        "width": 16,
        "height": 16
      },
      "bodySize": {
        "width": 15,
        "height": 15
      },
      "pinCount": 144,
      "pitch": 0.8,
      "packageType": "BGA",
      "color": "#121722",
      "pinColor": "#f59e0b",
      "blenderAsset": {
        "model": "assets/components/bga_neural.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Ball Grid Array neural acceleration processor with gold heat spreader."
    },
    {
      "id": "soic16_mux",
      "name": "74HC4067 16-Ch Multiplexer (SOIC-16)",
      "category": "ICs & Processors",
      "footprint": {
        "width": 10,
        "height": 6.2
      },
      "bodySize": {
        "width": 9.8,
        "height": 4
      },
      "pinCount": 16,
      "pitch": 1.27,
      "packageType": "SOIC",
      "color": "#232b3a",
      "pinColor": "#cbd5e1",
      "blenderAsset": {
        "model": "assets/components/soic16.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "High-speed 16-channel analog/digital multiplexer/demultiplexer."
    },
    {
      "id": "quantum_core",
      "name": "Cryo-Quantum Resonance Cell",
      "category": "Sci-Fi & Cores",
      "footprint": {
        "width": 26,
        "height": 26
      },
      "bodySize": {
        "width": 24,
        "height": 24
      },
      "pinCount": 8,
      "pitch": 4,
      "packageType": "CORE",
      "color": "#091a28",
      "accentColor": "#06b6d4",
      "pinColor": "#38bdf8",
      "blenderAsset": {
        "model": "assets/components/quantum_core.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Superconducting quantum resonance module with dual circular flux shields."
    },
    {
      "id": "cap_radial_100uf",
      "name": "Electrolytic Capacitor 100uF 50V",
      "category": "Passives & Discrete",
      "footprint": {
        "width": 6.5,
        "height": 6.5
      },
      "bodySize": {
        "width": 6.3,
        "height": 6.3
      },
      "pinCount": 2,
      "pitch": 2.5,
      "packageType": "CAN",
      "color": "#0284c7",
      "stripeColor": "#ffffff",
      "pinColor": "#94a3b8",
      "blenderAsset": {
        "model": "assets/components/cap_radial.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Low-ESR aluminum electrolytic radial capacitor with polarity indicator."
    },
    {
      "id": "cap_smd_0805",
      "name": "MLCC Ceramic Cap 10uF (0805)",
      "category": "Passives & Discrete",
      "footprint": {
        "width": 2.2,
        "height": 1.4
      },
      "bodySize": {
        "width": 2,
        "height": 1.25
      },
      "pinCount": 2,
      "pitch": 1.5,
      "packageType": "SMD",
      "color": "#b45309",
      "pinColor": "#cbd5e1",
      "blenderAsset": {
        "model": "assets/components/smd_0805.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Multi-layer ceramic chip capacitor, 0805 metric footprint."
    },
    {
      "id": "res_smd_0603",
      "name": "Precision Thick Film Resistor (0603)",
      "category": "Passives & Discrete",
      "footprint": {
        "width": 1.8,
        "height": 1
      },
      "bodySize": {
        "width": 1.6,
        "height": 0.8
      },
      "pinCount": 2,
      "pitch": 1.1,
      "packageType": "SMD",
      "color": "#1e293b",
      "pinColor": "#cbd5e1",
      "blenderAsset": {
        "model": "assets/components/smd_0603.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Thick-film chip resistor with laser-trimmed tolerance."
    },
    {
      "id": "diode_sod123",
      "name": "Schottky Barrier Diode (SOD-123)",
      "category": "Passives & Discrete",
      "footprint": {
        "width": 3,
        "height": 1.8
      },
      "bodySize": {
        "width": 2.7,
        "height": 1.6
      },
      "pinCount": 2,
      "pitch": 2,
      "packageType": "SMD",
      "color": "#0f172a",
      "pinColor": "#cbd5e1",
      "blenderAsset": {
        "model": "assets/components/sod123.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Low forward voltage drop Schottky barrier diode."
    },
    {
      "id": "header_40pin",
      "name": "Dual-Row Header 40-Pin (2x20 2.54mm)",
      "category": "Connectors & Buses",
      "footprint": {
        "width": 51,
        "height": 5.2
      },
      "bodySize": {
        "width": 50.8,
        "height": 5
      },
      "pinCount": 40,
      "pitch": 2.54,
      "packageType": "HEADER",
      "color": "#1e293b",
      "pinColor": "#f59e0b",
      "blenderAsset": {
        "model": "assets/components/header_40.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Standard 2x20 male expansion bus header with gold-plated pins."
    },
    {
      "id": "heatsink_alu",
      "name": "Extruded Aluminum Heatsink 28x28mm",
      "category": "Hardware & Thermal",
      "footprint": {
        "width": 28,
        "height": 28
      },
      "bodySize": {
        "width": 28,
        "height": 28
      },
      "pinCount": 2,
      "pitch": 20,
      "packageType": "THERMAL",
      "color": "#475569",
      "pinColor": "#64748b",
      "blenderAsset": {
        "model": "assets/components/heatsink.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "Black anodized cross-cut finned aluminum thermal dissipation block."
    },
    {
      "id": "led_bargraph_8x",
      "name": "8-Segment LED Status Bargraph",
      "category": "Connectors & Buses",
      "footprint": {
        "width": 20.5,
        "height": 6.5
      },
      "bodySize": {
        "width": 20,
        "height": 6
      },
      "pinCount": 16,
      "pitch": 2.54,
      "packageType": "DISPLAY",
      "color": "#090d16",
      "accentColor": "#10b981",
      "pinColor": "#94a3b8",
      "blenderAsset": {
        "model": "assets/components/led_bar.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "8-element telemetry status bar indicator with amber and cyan segments."
    },
    {
      "id": "testpoint_gold",
      "name": "Surface Mount Gold Test Point 1.2mm",
      "category": "Hardware & Thermal",
      "footprint": {
        "width": 1.5,
        "height": 1.5
      },
      "bodySize": {
        "width": 1.2,
        "height": 1.2
      },
      "pinCount": 1,
      "pitch": 0,
      "packageType": "PAD",
      "color": "#f59e0b",
      "pinColor": "#d97706",
      "blenderAsset": {
        "model": "assets/components/testpoint.obj",
        "scale": [
          1,
          1,
          1
        ]
      },
      "description": "High-conductivity gold plated surface probe test pad."
    }
  ],
  "assets": [],
  "tags": []
};
