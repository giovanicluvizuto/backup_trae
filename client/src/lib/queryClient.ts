import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { getApiUrl } from "./websocket-config";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  url: string,
  options?: {
    method?: string;
    body?: string;
    headers?: Record<string, string>;
  }
): Promise<any> {
  const { method = 'GET', body, headers = {} } = options || {};
  
  // Resolver URL usando getApiUrl para Android
  let resolvedUrl = url;
  if (url.startsWith('/api')) {
    const path = url.replace('/api', '');
    resolvedUrl = getApiUrl(path);
  }
  
  // Debug logs para ngrok
  if (window.location.hostname.includes('ngrok')) {
    console.log(`🔍 [NGROK DEBUG] API Request:`, {
      url,
      resolvedUrl,
      baseUrl: getApiUrl(),
      hostname: window.location.hostname,
      origin: window.location.origin
    });
  }
  
  // Add admin token for admin routes
  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  // Add admin authentication for admin routes (exclude public routes)
  if ((url.includes('/api/settings') && !url.includes('/api/settings/public')) || url.includes('/api/characters') || url.includes('/api/voice/preview')) {
    const adminToken = localStorage.getItem('admin_token');
    if (adminToken) {
      requestHeaders['x-admin-token'] = adminToken;
    }
  }
  
  try {
    const res = await fetch(resolvedUrl, {
      method,
      headers: requestHeaders,
      body,
      credentials: "include",
    });

    if (!res.ok) {
      const errorMsg = `${res.status}: ${(await res.text()) || res.statusText}`;
      
      // Debug adicional para ngrok
      if (window.location.hostname.includes('ngrok')) {
        console.error(`🚨 [NGROK DEBUG] API Error:`, {
          url: resolvedUrl,
          status: res.status,
          statusText: res.statusText,
          headers: Object.fromEntries(res.headers.entries())
        });
      }
      
      throw new Error(errorMsg);
    }

    const data = await res.json();
    
    // Debug de sucesso para ngrok
    if (window.location.hostname.includes('ngrok')) {
      console.log(`✅ [NGROK DEBUG] API Success:`, {
        url: resolvedUrl,
        dataSize: JSON.stringify(data).length,
        status: res.status
      });
    }

    return data;
  } catch (error) {
    console.error(`API request failed for ${resolvedUrl}:`, error);
    
    // Debug adicional para ngrok
    if (window.location.hostname.includes('ngrok')) {
      console.error(`🚨 [NGROK DEBUG] API Exception:`, {
        url: resolvedUrl,
        error: error.message,
        stack: error.stack
      });
    }
    
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const url = queryKey[0] as string;
    
    // Add admin token for admin routes (exclude public routes)
    const headers: Record<string, string> = {};
    
    if ((url.includes('/api/settings') && !url.includes('/api/settings/public')) || url.includes('/api/characters') || url.includes('/api/voice/preview')) {
      const adminToken = localStorage.getItem('admin_token');
      if (adminToken) {
        headers['x-admin-token'] = adminToken;
      }
    }
    
    const res = await fetch(url, {
      headers,
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: true,
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
    },
    mutations: {
      retry: false,
    },
  },
});
