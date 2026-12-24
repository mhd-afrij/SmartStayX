// PlannerService.js — Centralized API client for /api/planner/* and /api/travel/* endpoints.

const authCfg = (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {});

const PlannerService = {
  listDestinations: async (axios) => {
    const { data } = await axios.get('/api/destinations');
    return data?.destinations || [];
  },

  listHotels: async (axios) => {
    const { data } = await axios.get('/api/hotels/all');
    return data?.hotels || [];
  },

  autocompleteDestinations: async (axios, query) => {
    const { data } = await axios.get('/api/planner/destinations/autocomplete', { params: { q: query } });
    return data?.destinations || [];
  },

  searchPlaces: async (axios, { destination, category = 'attraction', limit = 12 }) => {
    const { data } = await axios.get('/api/planner/places/search', {
      params: { destination, category, limit },
    });
    return data?.results || [];
  },

  parseBrief: async (axios, token, prompt, preferences = {}) => {
    const { data } = await axios.post('/api/planner/brief/parse', { prompt, preferences }, authCfg(token));
    return data?.brief;
  },

  generateTrip: async (axios, token, { prompt, brief, tripId }) => {
    const { data } = await axios.post('/api/planner/generate', { prompt, brief, tripId }, authCfg(token));
    return data;
  },

  getTrip: async (axios, token, tripId) => {
    const { data } = await axios.get(`/api/travel/trips/${encodeURIComponent(tripId)}`, authCfg(token));
    return data?.trip;
  },

  getSharedTrip: async (axios, shareToken) => {
    const { data } = await axios.get(`/api/planner/shared/${encodeURIComponent(shareToken)}`);
    return data?.trip;
  },

  saveTrip: async (axios, token, tripId, payload) => {
    const { data } = await axios.put(`/api/travel/trips/${encodeURIComponent(tripId)}`, payload, authCfg(token));
    return data?.trip;
  },

  regenerateDay: async (axios, token, tripId, dayIndex) => {
    const { data } = await axios.post(
      `/api/planner/trips/${encodeURIComponent(tripId)}/regenerate-day`,
      { dayIndex },
      authCfg(token)
    );
    return data?.trip;
  },

  shareTrip: async (axios, token, tripId) => {
    const { data } = await axios.post(`/api/planner/trips/${encodeURIComponent(tripId)}/share`, {}, authCfg(token));
    return data;
  },
};

export default PlannerService;
