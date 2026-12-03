import {
  nexusmodsStoreAccountSync,
  useNexusModsStore,
} from "@/stores/nexusmods";
import { showLoggedOutModal } from "./loggedOutModal";

export async function loadApiKey() {
  // Is API key loaded?
  const apiKey = useNexusModsStore.getState().apiKey;
  if (apiKey) return apiKey;

  // If not, load account info:
  await nexusmodsStoreAccountSync.load();

  // Is the API key loaded now?
  const currentApiKey = useNexusModsStore.getState().apiKey;
  if (currentApiKey) return currentApiKey;

  return undefined;
}

export async function checkApiKey() {
  // Get API key from store or load from file:
  const apiKey = await loadApiKey();
  if (apiKey) return true;

  // If we got no API key, show a message to the user that they have to login:
  void showLoggedOutModal();
  return false;
}

export async function loadNexusModsAccount() {
  let account = useNexusModsStore.getState().getAccountInfo();
  if (!account) {
    await nexusmodsStoreAccountSync.load();
    account = useNexusModsStore.getState().getAccountInfo();
  }
  return account;
}
