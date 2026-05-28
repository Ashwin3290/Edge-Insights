/* global globalThis */
import axios from "axios";
import { dispatchMaintenanceEvent } from "../utils/maintenanceHelper";

export const getService = async (url, params) => {
  try {
    const accessToken = localStorage.getItem('accessToken');
    const keycloakToken = localStorage.getItem('keycloakToken')
    const res = await axios.get(url, {
      params,
      headers: {
        'authorization': `Bearer ${accessToken}`,
        'keycloak-token': keycloakToken,
        ...(!globalThis.isTeamsSDKInitialized && {
          'organization-id': localStorage.getItem('organization_id'),
          'user-id': localStorage.getItem('user_id')
        })
      }
    });
    return res;
  } catch (error) {
    dispatchMaintenanceEvent(error);
  }
};

export const postService = async (url, body, options = {}) => {
  try {
    console.log("called post api", url, body);
    const accessToken = localStorage.getItem('accessToken');
    const keycloakToken = localStorage.getItem('keycloakToken')

    const defaultHeaders = {
      "Content-Type": "application/json",
      'authorization': `Bearer ${accessToken}`,
      'keycloak-token': keycloakToken,
      ...(!globalThis.isTeamsSDKInitialized && {
        'organization-id': localStorage.getItem('organization_id'),
        'user-id': localStorage.getItem('user_id')
      })
    };

    const headers = { ...defaultHeaders, ...options?.headers };

    const res = await axios.post(url, body, {
      ...options,
      headers: headers
    });

    console.log("res from post", res);
    return res;
  } catch (error) {
    console.log("error from post api", error);
    dispatchMaintenanceEvent(error);
    throw error;
  }
};


export const deleteService = async (url, body) => {
  try {
    console.log("called delete api", url, body);
    const accessToken = localStorage.getItem('accessToken');
    const keycloakToken = localStorage.getItem('keycloakToken')

    const res = await axios.delete(url, {
      data: body,
      headers: {
        // 'user_id': user_id,
        'authorization': `Bearer ${accessToken}`,
        'keycloak-token': keycloakToken,
        ...(!globalThis.isTeamsSDKInitialized && {
          'organization-id': localStorage.getItem('organization_id'),
          'user-id': localStorage.getItem('user_id')
        })
      }
    });
    console.log("res from delete", res);
    return res;
  } catch (error) {
    console.log("error from delete api", error);
    dispatchMaintenanceEvent(error);
  }
};

export const putService = async (url, body) => {
  try {
    console.log("called put api", url, body);
    const accessToken = localStorage.getItem('accessToken');
    const keycloakToken = localStorage.getItem('keycloakToken')

    const res = await axios.put(url, body, {
      headers: {
        // 'user_id': user_id,
        'authorization': `Bearer ${accessToken}`,
        'keycloak-token': keycloakToken,
        ...(!globalThis.isTeamsSDKInitialized && {
          'organization-id': localStorage.getItem('organization_id'),
          'user-id': localStorage.getItem('user_id')
        })
      }
    });
    console.log("res from put", res);
    return res;
  } catch (error) {
    console.log("error from put api", error);
    dispatchMaintenanceEvent(error);
    throw error;
  }
};

export const patchService = async (url, body) => {
  try {
    console.log("called patch api", url, body);
    const accessToken = localStorage.getItem('accessToken');
    const keycloakToken = localStorage.getItem('keycloakToken')

    const res = await axios.patch(url, body, {
      headers: {
        // 'user_id': user_id,
        'authorization': `Bearer ${accessToken}`,
        'keycloak-token': keycloakToken,
        ...(!globalThis.isTeamsSDKInitialized && {
          'organization-id': localStorage.getItem('organization_id'),
          'user-id': localStorage.getItem('user_id')
        })
      }
    });
    console.log("res from patch", res);
    return res;
  } catch (error) {
    dispatchMaintenanceEvent(error);
  }
};