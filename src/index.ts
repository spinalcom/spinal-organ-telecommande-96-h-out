/*
 * Copyright 2022 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Free Software license Agreement ("Agreement")
 * carefully.
 *
 * This Agreement is a legally binding contract between
 * the Licensee (as defined below) and SpinalCom that
 * sets forth the terms and conditions that govern your
 * use of the Program. By installing and/or using the
 * Program, you agree to abide by all the terms and
 * conditions stated or referenced herein.
 *
 * If you do not agree to abide by these terms and
 * conditions, do not demonstrate your acceptance and do
 * not install or use the Program.
 * You should have received a copy of the license along
 * with this file. If not, see
 * <http://resources.spinalcom.com/licenses.pdf>.
 */

import { SpinalGraphService, SpinalNode, SpinalNodeRef } from "spinal-env-viewer-graph-service";
import { spinalCore, FileSystem } from "spinal-core-connectorjs_type";
//import cron = require('node-cron');
import * as config from "../config";
import { Utils } from "./utils"
import * as constants from "./constants"
import { RoomData } from "./types";
const utils = new Utils();



class SpinalMain {
    connect: spinal.FileSystem;



    constructor() {
        const url = `${config.hubProtocol}://${config.userId}:${config.userPassword}@${config.hubHost}:${config.hubPort}/`;
        this.connect = spinalCore.connect(url)
    }

    /**
     * 
     * Initialize connection with the hub and load graph
     * @return {*}
     * @memberof SpinalMain
     */
    public init() {
        return new Promise((resolve, reject) => {


            spinalCore.load(this.connect, config.digitalTwinPath, async (graph: any) => {
                await SpinalGraphService.setGraph(graph);
                console.log("Connected to the hub");
                resolve(graph);
            }, () => {
                reject()
            })
        });
    }



    /**
     * The main function of the class
     */
    public async MainJob() {
        const contextName = process.env.context;
        const categoryName = process.env.category;
        const groupName = process.env.group;


        const RoomList = await utils.getRoomList(contextName, categoryName, groupName);
        console.log("rooms found : ", RoomList.length);


        this.LightControl(RoomList);
        this.BlindControl(RoomList);
        this.VentiloControl(RoomList);
        this.HeatControl(RoomList);

    }

    public async getRoomData(room: SpinalNodeRef, endpointName: string, controlPoint: string, bimObjectGroup: string): Promise<RoomData> {
        const CP = await utils.getCommandControlPoint(room.id.get(), controlPoint);

        const endpoints = await utils.getEndpointForRoom(endpointName, room.id.get(), bimObjectGroup);
        return { room, CP: CP, endpointList: endpoints };
    }

    public async getRoomVentiloData(room: SpinalNodeRef, endpointName: string, controlPoint: string, bimObjectGroup: string): Promise<RoomData> {
        const CP = await utils.getCommandControlPoint(room.id.get(), controlPoint);

        const endpoints = await utils.getVentiloEndpointForRoom(endpointName, room.id.get(), bimObjectGroup);
        return { room, CP: CP, endpointList: endpoints };
    }


    public async LightControl(rooms: SpinalNodeRef[]) {


        const promises = rooms.map(async (room: SpinalNodeRef) => {
            const roomData = await this.getRoomData(room, constants.LumEndpointName, constants.LightControlPoint, process.env.groupe_luminaires);
            return roomData;
        });

        const roomList = await Promise.all(promises);
        await utils.BindRoomLight(roomList);
        console.log("done binding light control");

    }

    public async BlindControl(rooms: SpinalNodeRef[]) {


        const promeses2 = rooms.map(async (room: SpinalNodeRef) => {
            const roomData = this.getRoomData(room, constants.BlindEndpointName, constants.BlindControlPoint, process.env.groupe_store);
            return roomData;
        });

        const blindList = await Promise.all(promeses2);
        await utils.BindBlindControlPoint(blindList);
        //await utils.BindBlindRotationControlPoint(blindList);

        console.log("done binding blind control");

    }
    public async VentiloControl(rooms: SpinalNodeRef[]) {


        const promeses3 = rooms.map(async (room: SpinalNodeRef) => {
            const roomData = this.getRoomVentiloData(room, constants.VentiloEndpointName, constants.VentiloControlPoint, process.env.groupe_ventilo);
            return roomData;
        });
        const VentiloDataList = await Promise.all(promeses3);
        await utils.BindVentiloControlPoint(VentiloDataList);
        console.log("done binding ventilo control");


    }

    public async HeatControl(rooms: SpinalNodeRef[]) {


        const promeses4 = rooms.map(async (room: SpinalNodeRef) => {
            const roomData = this.getRoomData(room, constants.HeatEndpointName, constants.HeatControlPoint, process.env.groupe_capteurs);
            return roomData;
        });
        const HeatDataList = await Promise.all(promeses4);
        await utils.BindHeatControlPoint(HeatDataList);
        console.log("done binding heat control");
    }

}

async function Main() {
    try {
        console.log('Organ Start');
        const spinalMain = new SpinalMain();
        await spinalMain.init();
        await spinalMain.MainJob();
        //process.exit(0);
    }
    catch (error) {
        console.error(error);
        setTimeout(() => {
            console.log('STOP ERROR');
            process.exit(0);
        }, 5000);
    }
}


// Call main function
Main()