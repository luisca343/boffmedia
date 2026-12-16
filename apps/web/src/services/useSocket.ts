import { useEffect } from "react"
import useSocketStore from "../stores/useSocketStore"
import type { SmartRotomUser } from "@/types"
import { useSession } from "next-auth/react"

export function useSocket() {
    const { socket, connect, isConnecting } = useSocketStore()
    const { data: session, status } = useSession()
    const user = session?.user as SmartRotomUser | undefined
    
    // The socket is global: RotomNav owns its lifecycle. A screen leaving must not
    // close it for everyone else, so there is deliberately no cleanup here.
    useEffect(() => {
        if (user && !socket && !isConnecting) {
            connect(user)
        }
    }, [user, socket, connect, isConnecting])
    
    return { socket, isConnecting }
}

