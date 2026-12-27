// Public web client ID. No Google client secret is used.
const accountConfig = {
  clientId: "89421679257-g6j6nes5uop50hjhln1gvbg3phgh17en.apps.googleusercontent.com",
  production: "https://mossbound-beta.netlify.app",
  local: "http://127.0.0.1:5500"
};
if (typeof module !== "undefined") module.exports=accountConfig;
