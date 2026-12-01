import { commands } from "./bindings";

/** Wrapper around exported commands from Rust. */
const Downloads = {
  getDownloads: commands.downloadsGetDownloads,
  addDownload: commands.downloadsAddDownload,
  setDownloadStatus: commands.downloadsSetDownloadStatus,
  deleteDownload: commands.downloadsDeleteDownload,
};

export default Downloads;
