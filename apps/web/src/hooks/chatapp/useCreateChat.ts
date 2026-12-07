import { useCallback, useState } from "react";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { CreateChatDto } from "@boffmedia/shared";

// A write, so it runs only on submit. It used to sit on `useRotomRequest`, which
// fires its function once on mount: opening the modal posted an empty chat.
export function useCreateChat() {
  const [isLoading, setIsLoading] = useState(false);

  const createChat = useCallback(async (chatData: CreateChatDto) => {
    setIsLoading(true);
    try {
      return await ChatAppService.createChat(chatData);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { createChat, isLoading };
}
