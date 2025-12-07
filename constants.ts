
import { SimulationScenario } from './types';

export const SCENARIO_CUSTOM_UPLOAD = 'custom_upload';

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'clean',
    name: '正常线路',
    imageUrl: 'https://images.unsplash.com/photo-1474487548417-781cb714d22d?auto=format&fit=crop&w=1600&q=80', // Clear track
    description: 'Clear railway contact wire with clear sky background.'
  },
  {
    id: 'frost',
    name: '轻微霜冻',
    imageUrl: 'https://images.unsplash.com/photo-1485431142439-206429384e1d?auto=format&fit=crop&w=1600&q=80', // Frosty landscape/track
    description: 'Railway contact wire covered in a thin layer of white frost.'
  },
  {
    id: 'snow',
    name: '严重积雪',
    imageUrl: 'https://images.unsplash.com/photo-1517260739337-6799d2ab9ebb?auto=format&fit=crop&w=1600&q=80', // Snowy track
    description: 'Heavy snow accumulation on railway overhead lines and pantograph contact area.'
  },
  {
    id: 'ice',
    name: '重度结冰 (雨凇)',
    imageUrl: 'https://images.unsplash.com/photo-1675806637373-1001e3092576?auto=format&fit=crop&w=1600&q=80', // Ice storm
    description: 'Thick, clear glaze ice icicles hanging from the railway catenary wires. Dangerous conditions.'
  },
  {
    id: 'live_cam',
    name: '本机摄像头 (Webcam)',
    imageUrl: 'CAMERA_STREAM',
    description: 'Real-time video feed from the robot onboard camera. Analyze current view for ice or obstacles.'
  }
];

export const INITIAL_TELEMETRY = {
  battery: 100,
  altitude: 0,
  speed: 0,
  temperature: -5,
  coordinates: { lat: 39.9042, lng: 116.4074 },
  arm: {
    jointBase: 0,
    jointElbow: 0,
    extension: 0,
    tipTemp: 20,
    pressure: 0
  }
};