import api from "../apiMethod/apiMethod";

export const instituteLandingApi = {
  getLandingPage: () => api.get("/institute/me/landing-page"),

  updateLandingPage: (formData) =>
    api.put("/institute/me/landing-page", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
};
