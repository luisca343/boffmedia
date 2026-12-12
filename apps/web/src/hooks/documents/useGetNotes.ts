import { useRotomRequest } from "../useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";

export function useGetNotes() {
  const { data, error, isLoading, refetch, setData } = useRotomRequest(DocumentsService.getUserNotes)

  return {
    notes: data,
    error,
    isLoading,
    refetch,
    setNotes: setData
  }
}
