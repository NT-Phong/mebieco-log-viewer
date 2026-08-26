export const ActorType = {
  User: 1,
  System: 2,
  Device: 3,
} as const;

export type ActorType = typeof ActorType[keyof typeof ActorType];

export const ActionResult = {
  Success: 1,
  Failed: 2,
} as const;

export type ActionResult = typeof ActionResult[keyof typeof ActionResult];

export interface IoTInteraction {
  sequence: number;
  phase: string;
  code: number;
  attempt: number;
  methodName?: string;
  requestBody?: string | null;
  responseBody?: string | null;
  httpStatus?: number | null;
  deviceStatus?: number | null;
  outcome: string;
  sentAtUtc?: string;
  completedAtUtc?: string;
  requestTruncated?: boolean;
  responseTruncated?: boolean;
}

export interface IoTInteractionTrace {
  version: number;
  traceTruncated: boolean;
  interactions: IoTInteraction[];
}

export interface DeviceActivityLog {
  id: string;
  no: number;

  deviceId: string;
  deviceName: string;
  deviceCode: string;
  deviceType: number;
  deviceNumber: number;

  deviceHubId?: string;
  deviceHubName: string;
  hubIotDeviceId: string;
  pondId?: string;
  pondName: string;
  zoneId: string;

  actorType: ActorType;
  action: string;
  actionDetail?: string;
  result: ActionResult;
  errorMessage?: string;

  ioTTraceId?: string | null;
  ioTInteractionTrace?: IoTInteractionTrace | null;

  createdAt: string;
  createdBy?: string;
  actorName?: string | null;
}

export interface GetActivityLogsParams {
  deviceId?: string;
  deviceHubId?: string;
  pondId?: string;
  zoneId?: string;
  actorTypes?: ActorType[];
  results?: ActionResult[];
  actions?: string[];
  searchText?: string;
  startTime?: string;
  endTime?: string;

  ioTTraceId?: string;
  includeIoTRaw?: boolean;

  page?: number;
  pageSize?: number;
  orderBy?: 'createdAt desc' | 'createdAt asc' | 'no desc' | 'no asc';
  includeTotalCount?: boolean;
}

export interface PaginatedActivityLogs {
  items: DeviceActivityLog[];
  pageNumber: number;
  pageSize: number;
  totalCount?: number;
  totalPages?: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  isTotalCountExact: boolean;
}
