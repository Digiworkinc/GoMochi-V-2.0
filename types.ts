export enum AppStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
}

export interface AudioVolumeState {
  inputVolume: number;
  outputVolume: number;
}

export interface LiveConfig {
  voiceName: string;
}

export interface FileDownloadEvent {
  filename: string;
  content: string;
}