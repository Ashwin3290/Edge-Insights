// Demo stub: WS notifications disabled. Synchronous chat path is used instead.
import { createAsyncThunk } from '@reduxjs/toolkit'

export function* watchNotificationWS() {
  // no-op
}

export const fetchAllActualNotifications = createAsyncThunk(
  'notifications/fetchAll',
  async () => ({ data: { data: [] } })
)
