import { SpinalNodeRef } from "spinal-env-viewer-graph-service";


export type RoomData = {
    room: SpinalNodeRef;
    CP: SpinalNodeRef | undefined;
    endpointList: SpinalNodeRef[];
};
