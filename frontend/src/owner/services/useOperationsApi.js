// useOperationsApi.js — thin authenticated client for the owner operations endpoints.
// Keeps the axios/getToken/hotel-scoping boilerplate in one place for all five pages.
import { useCallback } from 'react'
import { useAppContext } from '../../context/useAppContext'

const useOperationsApi = () => {
  const { axios, getToken, selectedHotelId } = useAppContext()

  return useCallback(async (method, path, { body, params, responseType } = {}) => {
    const config = {
      headers: { Authorization: `Bearer ${await getToken()}` },
      params: { hotelId: selectedHotelId || 'all', ...params },
    }
    if (responseType) config.responseType = responseType
    try {
      const { data } = method === 'get' || method === 'delete'
        ? await axios[method](path, body !== undefined ? { ...config, data: body } : config)
        : await axios[method](path, body, config)
      if (data?.success === false) throw new Error(data.message || 'Request failed')
      return data
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || 'Request failed'
      throw new Error(message, { cause: error })
    }
  }, [axios, getToken, selectedHotelId])
}

export default useOperationsApi
