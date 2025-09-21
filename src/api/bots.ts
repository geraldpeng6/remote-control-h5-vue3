import http from './http'

export const listBots = () => http.get('/illya/bot/')
export const getBot = (id: number) => http.get('/illya/bot/', { params: { id } })
export const createBot = (payload: any) => http.post('/illya/bot/', payload)
export const updateBotStatus = (id: number, status: number) => http.put('/illya/bot/', { id, status })
export const deleteBot = (id: number) => http.delete('/illya/bot/', { data: { id } })
