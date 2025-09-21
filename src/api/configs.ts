import http from './http'

// 预设管理
export const listPresets = () => http.get('/illya/presets/')
export const savePreset = (name: string, content: any) => http.post('/illya/presets/', { name, content })
export const deletePreset = (name: string) => http.delete('/illya/presets/', { data: { name } })
