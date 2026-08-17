import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { SEED_CONTACTS } from "../data";
import type { Contact } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { usePhoneCoreStore } from "./phoneCoreStore";

const uid = () => Math.random().toString(36).slice(2, 10);

type ContactsContextType = {
  contacts: Contact[];
  setContacts: (contacts: Contact[]) => void;
  addContact: (c: Omit<Contact, "id">) => void;
  editContact: (contact: Contact) => void;
  removeContact: (id: string) => void;
  toggleFavorite: (id: string) => void;
  blockContact: (number: string) => void;
  unblockContact: (number: string) => void;
};

const ContactsContext = createContext<ContactsContextType | null>(null);

type ContactMutationResponse = {
  ok?: boolean;
  contacts?: Contact[];
};

export function ContactsProvider({ children }: { children: ReactNode }) {
  const { activeDeviceId, activePhoneId } = usePhoneCoreStore();
  const [contacts, setContactsState] = useState<Contact[]>(() => isFiveMEnv() ? [] : SEED_CONTACTS);

  const withDeviceContext = useCallback(<T extends Record<string, unknown>>(data: T) => ({
    ...data,
    deviceId: activeDeviceId,
    phoneId: activePhoneId,
  }), [activeDeviceId, activePhoneId]);

  const applyServerContacts = useCallback((response: ContactMutationResponse | null) => {
    if (Array.isArray(response?.contacts)) setContactsState(response.contacts);
  }, []);

  // NUI Event Listeners
  useNuiEvent<Contact[]>("setContacts", (data) => {
    if (Array.isArray(data)) {
      setContactsState(data);
    }
  });

  useNuiEvent("phone:deviceReady", () => {
    if (isFiveMEnv()) setContactsState([]);
  });

  useNuiEvent("phone:deviceClosed", () => {
    if (isFiveMEnv()) setContactsState([]);
  });

  useNuiEvent<Contact>("contacts:addContact", (contact) => {
    if (contact && contact.id) {
      setContactsState((prev) => [...prev.filter((c) => c.id !== contact.id), contact]);
    }
  });

  useNuiEvent<{ id: string }>("contacts:removeContact", (data) => {
    if (data?.id) {
      setContactsState((prev) => prev.filter((c) => c.id !== data.id));
    }
  });

  const addContact = useCallback((c: Omit<Contact, "id">) => {
    const newContact = { id: uid(), ...c };
    setContactsState((prev) => [...prev, newContact]);

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("addContact", withDeviceContext(newContact))
        .then((response) => {
          if (response?.ok === false) {
            setContactsState((prev) => prev.filter((contact) => contact.id !== newContact.id));
            return;
          }
          applyServerContacts(response);
        });
    }
  }, [applyServerContacts, withDeviceContext]);

  const editContact = useCallback((contact: Contact) => {
    setContactsState((prev) =>
      prev.map((c) => (c.id === contact.id ? contact : c)),
    );

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("editContact", withDeviceContext(contact))
        .then(applyServerContacts);
    }
  }, [applyServerContacts, withDeviceContext]);

  const removeContact = useCallback((id: string) => {
    setContactsState((prev) => prev.filter((c) => c.id !== id));

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("removeContact", withDeviceContext({ id }))
        .then(applyServerContacts);
    }
  }, [applyServerContacts, withDeviceContext]);

  const toggleFavorite = useCallback((id: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c)),
    );

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("toggleFavoriteContact", withDeviceContext({ id }))
        .then(applyServerContacts);
    }
  }, [applyServerContacts, withDeviceContext]);

  const blockContact = useCallback((number: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.number === number ? { ...c, blocked: true } : c)),
    );

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("blockNumber", withDeviceContext({ number }))
        .then(applyServerContacts);
    }
  }, [applyServerContacts, withDeviceContext]);

  const unblockContact = useCallback((number: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.number === number ? { ...c, blocked: false } : c)),
    );

    if (isFiveMEnv()) {
      void fetchNui<ContactMutationResponse>("unblockNumber", withDeviceContext({ number }))
        .then(applyServerContacts);
    }
  }, [applyServerContacts, withDeviceContext]);

  return (
    <ContactsContext.Provider
      value={{
        contacts,
        setContacts: setContactsState,
        addContact,
        editContact,
        removeContact,
        toggleFavorite,
        blockContact,
        unblockContact,
      }}
    >
      {children}
    </ContactsContext.Provider>
  );
}

export function useContactsStore() {
  const ctx = useContext(ContactsContext);
  if (!ctx) throw new Error("useContactsStore must be used inside <ContactsProvider>");
  return ctx;
}
