import { nxmLinksQueueService } from "@/services/nxm";
import { activeTabAtom } from "@/views/mods/atoms";
import { useSetAtom } from "jotai";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

/**
 * Redirect to /mods when nxm:// url was opened.
 */
export function useNxmRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const setModTab = useSetAtom(activeTabAtom);
  // Subscribe only once, but always check the latest location:
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  });
  useEffect(() => {
    return nxmLinksQueueService.subscribe(() => {
      if (locationRef.current.pathname !== "/mods") {
        void navigate("/mods");
        setModTab("modorder");
        console.log("Navigating to /mods");
      }
    }, true);
  }, [navigate, setModTab]);
}
