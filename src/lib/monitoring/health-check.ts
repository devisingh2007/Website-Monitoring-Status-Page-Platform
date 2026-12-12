
import "server-only";
import http from "node:http";
import https from "node:https";
import { validateMonitorTarget } from "./validateUrl";


export type HttpMethod = "GET" | "HEAD" | "POST";


export interface HealthCheckResult {
  status: "success" | "failure";
  statusCode: number | null;
  responseTime: number;
  errorMessage: string | null;
}

interface HealthCheckOptions {
  url: string;
  timeout: number;
  method?: HttpMethod;
  expectedStatusCodes?: number[];
  maxRedirects?: number;
}

function requestWithPinnedIp(
  targetUrl: URL,
  pinnedIp: string,
  family: 4 | 6,
  method: HttpMethod,
  timeout: number
): Promise<{ statusCode: number; locationHeader?: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const isHttps = targetUrl.protocol === "https:";
    const client = isHttps ? https : http;

    const port = targetUrl.port
      ? Number(targetUrl.port)
      : isHttps ? 443 : 80;

    const request = client.request(
      {
        host: pinnedIp,
        port,
        family,
        path: targetUrl.pathname + targetUrl.search,
        method,
        timeout,
        ...(isHttps ? { servername: targetUrl.hostname } : {}),
        headers: {
          Host: targetUrl.host,
          "User-Agent": "ArgusSiteSentinel-Monitor/1.0",
          Accept: "*/*",
        },
      },
      (response) => {
        if (settled) {
          response.destroy();
          return;
        }
        settled = true;

        const location = response.headers.location;
        const result = {
          statusCode: response.statusCode ?? 0,
          locationHeader: Array.isArray(location) ? location[0] : location,
        };

        // Headers are sufficient for status/redirect checks; abort body download immediately
        response.destroy();
        request.destroy();
        resolve(result);
      }
    );

    request.on("timeout", () => {
      if (settled) return;
      settled = true;
      request.destroy(new Error("REQUEST_TIMEOUT"));
    });

    request.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });

    request.end();
  });
}



export async function performHealthCheck({
  url,
  timeout,
  method = "GET",
  expectedStatusCodes = [200],
  maxRedirects = 3,
}: HealthCheckOptions): Promise<HealthCheckResult> {

  const startTime = Date.now();

  try {

    let currentUrl = url;
    let redirectCount = 0;

  

    while (true) {

      
      const validation = await validateMonitorTarget(currentUrl);

      if (!validation.valid ||!validation.resolvedIp ||!validation.family) {
        return {
          status: "failure",
          statusCode: null,
          responseTime: Date.now() - startTime,
          errorMessage: validation.message,
        };
      }

      const parsedUrl = new URL(currentUrl);

    
      const remainingTime = timeout - (Date.now() - startTime);
      if (remainingTime <= 0) {
        return {
          status: "failure",
          statusCode: null,
          responseTime: Date.now() - startTime,
          errorMessage: "Request timed out",
        };
      }

    
      const response = await requestWithPinnedIp(
        parsedUrl,
        validation.resolvedIp,
        validation.family,
        method,
        remainingTime
      );

      const statusCode = response.statusCode;

     

      const redirectCodes = [301, 302, 303, 307, 308];

      const isRedirect = redirectCodes.includes(statusCode);

     
      if (isRedirect &&response.locationHeader &&!expectedStatusCodes.includes(statusCode)) {

        // Check redirect limit
        if (redirectCount >= maxRedirects) {
          return {
            status: "failure",
            statusCode,
            responseTime: Date.now() - startTime,
            errorMessage: "Too many redirects",
          };
        }

        // Generate new URL from Location header
        currentUrl = new URL(
          response.locationHeader,
          parsedUrl
        ).toString();

        redirectCount++;

       
        continue;
      }

    

      const isSuccess = expectedStatusCodes.includes(statusCode);

      return {
        status: isSuccess ? "success" : "failure",
        statusCode,
        responseTime: Date.now() - startTime,
        errorMessage: isSuccess
          ? null
          : `Unexpected HTTP status: ${statusCode}`,
      };
    }

  } catch (error) {


    let errorMessage = "Unknown health check error";

    if (error instanceof Error) {
      errorMessage =
        error.message === "REQUEST_TIMEOUT"
          ? "Request timed out"
          : error.message;
    }

    return {
      status: "failure",
      statusCode: null,
      responseTime: Date.now() - startTime,
      errorMessage,
    };
  }
}
