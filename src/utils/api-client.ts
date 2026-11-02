import axios from "axios";
import { environment } from "../config/environment";

export function createApiClient() {
  return axios.create({
    baseURL: environment.apiBaseUrl,
    timeout: environment.apiTimeoutMs,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    }
  });
}
