import { commands, events } from "./bindings";

/** Wrapper around exported commands from Rust. */
const Downloads = {
  getDownloads: commands.downloadsGetDownloads,
  addDownload: commands.downloadsAddDownload,
  setDownloadStatus: commands.downloadsSetDownloadStatus,
  deleteDownload: commands.downloadsDeleteDownload,
  events: {
    downloadAbort: events.downloadAbort,
  },
};

export default Downloads;
