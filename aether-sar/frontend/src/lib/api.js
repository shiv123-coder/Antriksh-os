import { Client } from "@gradio/client";

// Use environment variable first. If we are running the backend locally for a demo, we can put the localtunnel/ngrok URL here!
const SPACE_ID = import.meta.env.VITE_API_BASE_URL || 'https://gentle-camels-film.loca.lt';
let gradioClient = null;

async function getClient() {
  if (!gradioClient) {
    gradioClient = await Client.connect(SPACE_ID);
  }
  return gradioClient;
}

export async function apiFetch(path, { token, method = 'GET', body, isFormData = false } = {}) {
  const client = await getClient();
  const bearerToken = token ? `Bearer ${token}` : "";

  try {
    if (path === '/api/predict') {
      const response = await client.predict("/predict", [
        body.sar_url,
        body.optical_url,
        bearerToken
      ]);
      const data = JSON.parse(response.data[0]);
      if (data.error) throw new Error(data.error);
      return data;
    }
    
    if (path === '/api/fetch-live') {
      const response = await client.predict("/fetch_live", [
        body.lat,
        body.lng,
        body.date_start,
        body.date_end,
        bearerToken
      ]);
      const data = JSON.parse(response.data[0]);
      if (data.error) throw new Error(data.error);
      return data;
    }
    
    if (path === '/api/upload') {
      // Body is FormData, we need to extract the file
      const file = body.get('file'); 
      const response = await client.predict("/upload_image", [
        file, 
        bearerToken
      ]);
      const data = JSON.parse(response.data[0]);
      if (data.error) throw new Error(data.error);
      return data;
    }
    
    if (path.startsWith('/api/history')) {
      // Extract limit from query string
      let limit = 20;
      if (path.includes('?')) {
        const urlParams = new URLSearchParams(path.split('?')[1]);
        limit = urlParams.get('limit') || 20;
      }
      const response = await client.predict("/get_history", [
        Number(limit), 
        bearerToken
      ]);
      const data = JSON.parse(response.data[0]);
      if (data.error) throw new Error(data.error);
      return data;
    }

    // Fallback for health check or unknown routes
    if (path === '/api/health') {
        return { status: "ok" };
    }

    // If an admin tries to use a removed route
    if (path.startsWith('/api/admin')) {
      throw new Error("Admin endpoints have been removed in the new Gradio backend architecture. Please access logs directly on Hugging Face Spaces or MongoDB.");
    }

    throw new Error(`Endpoint ${path} is not supported in the new Gradio backend.`);
  } catch (err) {
    throw new Error(err.message || 'Request failed');
  }
}
