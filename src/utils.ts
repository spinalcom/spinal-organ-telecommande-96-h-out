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

import { SpinalGraphService, SpinalNodeRef } from "spinal-env-viewer-graph-service";
import { SpinalNode } from "spinal-model-graph"
import { spinalCore, Process } from "spinal-core-connectorjs_type";
import * as constants from "./constants"
import { NetworkService, InputDataEndpoint, InputDataEndpointDataType, InputDataEndpointType } from "spinal-model-bmsnetwork"
import { SpinalAttribute } from "spinal-models-documentation/declarations";
import { attributeService, ICategory } from "spinal-env-viewer-plugin-documentation-service";
import {RoomData } from "./types";
import { ProcessBind } from "./processBind";
import { all } from "axios";
export const networkService = new NetworkService()



/**
 * @export
 * @class Utils
 */
export class Utils {
    processBind: ProcessBind = new ProcessBind();
    ATTRIBUTE_NAME = "controlValue";
    INIT_ZONE_MODE = "initZoneMode";
    ATTRIBUTE_CATEGORY_NAME = "default";
    DEFAULT_COMMAND_VALUE = "null";
    store_filter = "SRG_ELE_Moteur store";


    /**
     

    /**
     * Function that returns Positions from an equipment context 
     * @param  {string} contextName
     * @param  {string} categoryName
     * @param  {string} GroupName
     * @returns Promise
     */
    public async getRoomList(ContextName: string, CategoryName: string, GroupName: string): Promise<SpinalNodeRef[]> {
        try {
            const Context = SpinalGraphService.getContext(ContextName);
            if (!Context) {
                console.log("Context not found");
                return [];
            }
            //console.log("Context found:", Context.info.name.get());

            const ContextID = Context.info.id.get();
            const category = (await SpinalGraphService.getChildren(ContextID, ["hasCategory"])).find(child => child.name.get() === CategoryName);
            if (!category) {
                console.log("Category 'Typologie' not found");
                return [];
            }
            //console.log("Category found:", category.name.get());

            const categoryID = category.id.get();
            const Groups = await SpinalGraphService.getChildren(categoryID, ["hasGroup"]);
            if (Groups.length === 0) {
                console.log("No groups found under the category");
                return [];
            }
            //console.log("Groups found :", Groups.map(group => group.name.get()));

            const RoomGroup = Groups.find(group => group.name.get() === GroupName);
            if (!RoomGroup) {
                console.log("Group  not found");
                return [];
            }

            //console.log("Group 'Positions de travail' found:", RoomGroup);

            const roomlist = await SpinalGraphService.getChildren(RoomGroup.id.get(), ["groupHasgeographicRoom"]);
            if (roomlist.length === 0) {
                console.log("rooms not found in the group");
                return [];
            }

            return roomlist;

        } catch (error) {
            console.error("Error in getRoomList:", error);
            return [];
        }
    }

    public async getCommandControlPoint(workpositionId: string, controlPointName: String): Promise<SpinalNodeRef | undefined> {
        const NODE_TO_CONTROL_POINTS_RELATION = "hasControlPoints";
        const CONTROL_POINTS_TO_BMS_ENDPOINT_RELATION = "hasBmsEndpoint";

        // Fetch all control points associated with the work position
        const allControlPoints = await SpinalGraphService.getChildren(workpositionId, [NODE_TO_CONTROL_POINTS_RELATION]);

        if (allControlPoints.length > 0) {
            for (const controlPoint of allControlPoints) {
                // Fetch all BMS endpoints associated with the control point
                const allBmsEndpoints = await SpinalGraphService.getChildren(controlPoint.id.get(), [CONTROL_POINTS_TO_BMS_ENDPOINT_RELATION]);

                if (allBmsEndpoints.length > 0) {
                    for (const bmsEndPoint of allBmsEndpoints) {
                        // Check if the BMS endpoint matches the criteria
                        if (bmsEndPoint.name.get() === controlPointName) {
                            const nodeElement = await bmsEndPoint.element.load();
                            if (nodeElement.get().command === 1) {
                                return bmsEndPoint; // Return the matching endpoint
                            }
                        }
                    }
                }
            }
        }

        // Return undefined if no matching endpoint is found
        return undefined;
    }

    public async getEndpointForRoom(endpointName: string, roomId: string, bimObjectGroup : string): Promise<SpinalNodeRef[]> {
        const NODE_TO_ENDPOINT_RELATION = "hasBmsEndpoint";
        const NODE_TO_BIM_OBJECT_RELATION = "hasBimObject";
        const matchingEndpoints: SpinalNodeRef[] = [];

        const allBimObjects = await SpinalGraphService.getChildren(roomId, [NODE_TO_BIM_OBJECT_RELATION]);
        if (allBimObjects.length === 0) {
            console.log("No BIM objects found for the room with ID:", roomId);
            return [];
        }
        for (const bimObject of allBimObjects) {

            const parents = await SpinalGraphService.getParents(bimObject.id.get(), ["groupHasBIMObject"]);
            if (parents.length !== 0) {
                const isobject = parents.some(parent => parent.name.get() == bimObjectGroup);
                if (isobject) {
                    const endpoints = await SpinalGraphService.getChildren(bimObject.id.get(), [NODE_TO_ENDPOINT_RELATION]);
                    if (endpoints.length !== 0) {
                        const matchingEndpoint = endpoints.filter(endpoint => endpoint.name.get().includes(endpointName) && !endpoint.name.get().toLowerCase().includes("cmd"));
                        matchingEndpoints.push(...matchingEndpoint);
                    }
                }
            }
        }
        

        

        return matchingEndpoints; // Return the list of matching endpoints
    }

    public async getVentiloEndpointForRoom(endpointName: string, roomId: string, bimObjectGroup : string): Promise<SpinalNodeRef[]> {
        const NODE_TO_ENDPOINT_RELATION = "hasBmsEndpoint";
        const NODE_TO_BIM_OBJECT_RELATION = "hasBimObject";
        const matchingEndpoints: SpinalNodeRef[] = [];

        const allBimObjects = await SpinalGraphService.getChildren(roomId, [NODE_TO_BIM_OBJECT_RELATION]);
        if (allBimObjects.length === 0) {
            console.log("No BIM objects found for the room with ID:", roomId);
            return [];
        }
        for (const bimObject of allBimObjects) {

            const parents = await SpinalGraphService.getParents(bimObject.id.get(), ["groupHasBIMObject"]);
            if (parents.length !== 0) {
                const isobject = parents.some(parent => parent.name.get() == bimObjectGroup);
                if (isobject) {
                    const endpoints = await SpinalGraphService.getChildren(bimObject.id.get(), [NODE_TO_ENDPOINT_RELATION]);
                    if (endpoints.length !== 0) {
                        const matchingEndpoint = endpoints.filter(endpoint => endpoint.name.get() === endpointName);
                        matchingEndpoints.push(...matchingEndpoint);
                    }
                }
            }
        }
        

        

        return matchingEndpoints; // Return the list of matching endpoints
    }
    

    /**
        * Function that search for the targeted attribute of a node and update it's value 
        * @param  {SpinalNode} endpointNode
        * @param  {any} valueToPush
        * @returns Promise
        */
    public async updateControlValueAttribute(endpointNode: SpinalNode<any>, attributeCategoryName: string | ICategory, attributeName: string, valueToPush: any): Promise<SpinalAttribute | undefined> {
        const attribute = await this._getEndpointControlValue(endpointNode, attributeCategoryName, attributeName)
        if (attribute) {
            attribute.value.set(valueToPush);
            console.log(attributeName+ " of : " + endpointNode.info.name.get() +" ==>  is updated with the value : " + attribute.value);
            return attribute;
        }
        else {
            console.log(valueToPush + " value to push in node : " + endpointNode.info.name.get() + " -- ABORTED !");
        }
    }



    /**
        * Function that search and return the targeted attribute. Creates it if it doesn't exist with a default value of null
        * @param  {SpinalNode} endpointNode
        * @returns Promise
        */
    public async _getEndpointControlValue(endpointNode: SpinalNode<any>, attributeCategoryName: string | ICategory, attributeName: string): Promise<SpinalAttribute> {
        const attribute = await attributeService.findOneAttributeInCategory(endpointNode, attributeCategoryName, attributeName)
        if (attribute != -1) return attribute;

        return attributeService.addAttributeByCategoryName(endpointNode, this.ATTRIBUTE_CATEGORY_NAME, attributeName, this.DEFAULT_COMMAND_VALUE);
    }

    public async BindRoomLight(LumList: RoomData[]) {
        for (const item of LumList) {
            const { room : Room, CP : LightCP, endpointList : lightEndpoints } = item;

            if (LightCP != undefined && lightEndpoints.length > 0) {
                console.log("Binding control point:", LightCP.name.get(), "for room", Room.name.get());
                let CPmodifDate = LightCP.directModificationDate;
                
                // Surveiller les modifications pour ce controlPoint
                this.processBind.addBind(CPmodifDate,
                    // CPmodifDate.bind(async () => {
                    async () => {
                        console.log("Control Point modified:", LightCP.name.get());
                        //await this.bindControlPointCallBack(item);
                        const endpointValue = (await LightCP.element.load()).currentValue.get();
                        const newvalue = (endpointValue*100).toString();
                        console.log("Endpoint value for", LightCP.name.get(), ":", endpointValue);
                        for (const endp of lightEndpoints) {
                            // add code to update the pourcEndpoint with the value of the control point and to update the updateEndpoint with "1" to trigger the action in bms network
                            //await this.updateEndpointValue(info.pourcEndpoint, endpointValue);
                            console.log("updating endpoint with value ", ":" , newvalue);

                            await this.updateEndpointValue(endp, newvalue);
                        }

                    })
                // }, false);
            }
        }
    }
    public async BindHeatControlPoint(HeatList: RoomData[]) {

        for (const item of HeatList) {
            const { room : Room, CP : HeatCP, endpointList : heatEndpoints } = item;

            if (HeatCP != undefined && heatEndpoints.length > 0) {
                console.log("Binding control point:", HeatCP.name.get(), "for room", Room.name.get());
                let CPmodifDate = HeatCP.directModificationDate;
                
                // Surveiller les modifications pour ce controlPoint
                this.processBind.addBind(CPmodifDate,
                    async () => {
                        console.log("Control Point modified:", HeatCP.name.get());
                        const endpointValue = (await HeatCP.element.load()).currentValue.get();
                        console.log("Endpoint value for", HeatCP.name.get(), ":", endpointValue);
                        for (const endp of heatEndpoints) {
                            console.log("updating endpoint with value ", ":" , endpointValue);

                            await this.updateEndpointValue(endp, endpointValue);
                        }

                    })
            }
        }
    }

    public async updateEndpointValue(endpoint: SpinalNodeRef, valueToPush: string) {
        const endpointNode = SpinalGraphService.getRealNode(endpoint.id.get());
        //update controlValue attribute for the endpoint sig_Hauteur
        await this.updateControlValueAttribute(endpointNode, this.ATTRIBUTE_CATEGORY_NAME, this.ATTRIBUTE_NAME, valueToPush);
        endpointNode.info.directModificationDate.set(Date.now());
    }

    public async BindBlindControlPoint(BlindsList: RoomData[]) {

        for (const item of BlindsList) {
            const { room : Room, CP: controlPoint, endpointList: endpoints } = item;

            // Vérifier si controlPoint et PosINFO sont valides
            if (controlPoint != undefined && endpoints.length > 0) {
                console.log("Binding control point:", controlPoint.name.get(), "for room", Room.name.get());

                let CPmodifDate = controlPoint.directModificationDate;
                //console.log("DirectModificationDate for", controlPoint.name.get(), ":", CPmodifDate.get(), [CPmodifDate._server_id]);
                // Surveiller les modifications pour ce controlPoint
                // CPmodifDate.bind(async () => {
                this.processBind.addBind(CPmodifDate, async () => {
                    console.log("Control Point modified:", controlPoint.name.get());
                    for (const endpoint of endpoints) {
                        const endpValue = (await controlPoint.element.load()).currentValue.get();
                        const newvalue = (endpValue*1000).toString();
                        await this.updateEndpointValue(endpoint, newvalue);
                    }
                });
                // }, false);
            }
        }

    }

    /*public async BindStoresRotationControlPoint(posList: PositionsDataStore[]) {

        for (const item of posList) {
            const { position, CP : controlPoint, CP_Rotation: controlRotationPoint, storeINFO } = item;

            // Vérifier si controlPoint et PosINFO sont valides
            if (controlRotationPoint != undefined && storeINFO.length > 0) {
                console.log("Binding control point:", controlRotationPoint.name.get(), "for position", position.name.get());

                let CPmodifDate = controlRotationPoint.directModificationDate;
                //console.log("DirectModificationDate for", controlRotationPoint.name.get(), ":", CPmodifDate.get(), [CPmodifDate._server_id]);
                // Surveiller les modifications pour ce controlPoint
                // CPmodifDate.bind(async () => {
                this.processBind.addBind(CPmodifDate, async () => {
                    console.log("Control Point modified:", controlRotationPoint.name.get());
                    for (const info of storeINFO) {
                        const endpValue = (await controlRotationPoint.element.load()).currentValue.get();
                        await this.updateEndpointValue(info.posLamelleEndpoint, endpValue);
                    }
                });
                // }, false);
            }
        }

    }*/


   

   

   
    public async BindVentiloControlPoint(VentiloDataList: RoomData[]) {

        for (const item of VentiloDataList) {
            const { room, CP: controlPoint, endpointList: endpoints } = item;
            //console.log(endpoints, "Endpoints for room", room.name.get());


            if (controlPoint != undefined && endpoints.length > 0) {
                console.log("Binding Ventilo control point:", controlPoint.name.get(), "for room", room.name.get());

                let CPmodifDate = controlPoint.directModificationDate;
                  //console.log("DirectModificationDate for", controlPoint.name.get(), ":", CPmodifDate.get(), [CPmodifDate._server_id]);
                // Surveiller les modifications pour ce controlPoint
                // CPmodifDate.bind(async () => {
                this.processBind.addBind(CPmodifDate, async () => {
                    console.log("Control Point modified:", controlPoint.name.get() ,"for room", room.name.get());
                    const endpValue = (await controlPoint.element.load()).currentValue.get();
                    console.log("Updating ventilo endpoint with value:", endpValue);
                    for (const endpoint of endpoints) {
                        await this.updateEndpointValue(endpoint, endpValue);
                    }
                    //console.log("Ventilo endpoint updated for room", room.name.get());
                });
                // }, false);
            }
        }
    }

}