'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'

function NewVisitContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const storeId = searchParams.get('store')

  const [store, setStore] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [checkingIn, setCheckingIn] = useState(false)
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  useEffect(() => {
    if (!storeId) {
      router.push('/agent')
      return
    }

    // Get store details
    fetch(`/api/stores/${storeId}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          router.push('/agent')
          return
        }
        setStore(data)
        setLoading(false)
      })
      .catch(() => {
        router.push('/agent')
      })
  }, [storeId, router])

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this browser')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        })
        setLocationError(null)
      },
      (error) => {
        setLocationError('Unable to get your location. You can still check in manually.')
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    )
  }

  const handleCheckIn = async () => {
    if (!store) return

    setCheckingIn(true)

    try {
      const response = await fetch('/api/visits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          company_id: store.id,
          check_in_latitude: location?.lat,
          check_in_longitude: location?.lng,
          geo_verified: location ? isWithinRange(location, store.addresses?.[0]) : false
        })
      })

      const data = await response.json()

      if (response.ok) {
        router.push(`/agent/visits/${data.visit.id}`)
      } else {
        alert(data.error || 'Failed to check in')
      }
    } catch (error) {
      alert('Failed to check in. Please try again.')
    } finally {
      setCheckingIn(false)
    }
  }

  const isWithinRange = (userLocation: {lat: number, lng: number}, storeAddress: any) => {
    if (!storeAddress?.latitude || !storeAddress?.longitude) return false

    const distance = getDistance(
      userLocation.lat, userLocation.lng,
      storeAddress.latitude, storeAddress.longitude
    )

    return distance <= 0.2 // 200 meters
  }

  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371 // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1)
    const dLon = deg2rad(lon2 - lon1)
    const a =
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
      Math.sin(dLon/2) * Math.sin(dLon/2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
    const d = R * c // Distance in km
    return d
  }

  const deg2rad = (deg: number) => {
    return deg * (Math.PI/180)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading store details...</p>
        </div>
      </div>
    )
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400">Store not found.</p>
          <Link href="/agent" className="text-blue-400 hover:text-blue-300 mt-4 inline-block">
            Back to stores
          </Link>
        </div>
      </div>
    )
  }

  const address = store.addresses?.[0]
  const canCheckIn = location || locationError

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href={`/agent/stores/${store.id}`}
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Store
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="text-center mb-8">
              <h3 className="text-lg leading-6 font-medium text-white">
                Check In to {store.name}
              </h3>
              <p className="mt-1 text-sm text-gray-400">
                Start your visit by checking in at the store location
              </p>
            </div>

            <div className="space-y-6">
              <div className="bg-gray-950 rounded-lg p-4">
                <h4 className="text-sm font-medium text-white mb-2">Store Details</h4>
                <div className="text-sm text-gray-400">
                  <p>{store.name}</p>
                  {address && (
                    <p>
                      {address.line1}, {address.city} {address.postcode}
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-gray-950 rounded-lg p-4">
                <h4 className="text-sm font-medium text-white mb-2">Location Check</h4>
                {!location && !locationError && (
                  <div>
                    <p className="text-sm text-gray-400 mb-3">
                      We need your location to verify you're at the store. This helps ensure accurate visit tracking.
                    </p>
                    <button
                      onClick={requestLocation}
                      className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm"
                    >
                      Get My Location
                    </button>
                  </div>
                )}

                {location && (
                  <div className="text-sm">
                    <p className="text-green-600 font-medium">✓ Location obtained</p>
                    <p className="text-gray-400">
                      {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                    </p>
                    {address?.latitude && address?.longitude && (
                      <p className={`text-sm mt-1 ${
                        isWithinRange(location, address) ? 'text-green-600' : 'text-yellow-600'
                      }`}>
                        {isWithinRange(location, address)
                          ? '✓ Within 200m of store location'
                          : '⚠ More than 200m from store location'
                        }
                      </p>
                    )}
                  </div>
                )}

                {locationError && (
                  <div className="text-sm">
                    <p className="text-yellow-600">{locationError}</p>
                    <p className="text-gray-400 mt-1">
                      You can still check in, but the visit won't be geo-verified.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-center space-x-4">
                <Link
                  href={`/agent/stores/${store.id}`}
                  className="bg-gray-900 py-2 px-4 border border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-300 hover:bg-gray-800"
                >
                  Cancel
                </Link>
                <button
                  onClick={handleCheckIn}
                  disabled={!canCheckIn || checkingIn}
                  className="bg-green-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {checkingIn ? 'Checking In...' : 'Check In & Start Visit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function NewVisitPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    }>
      <NewVisitContent />
    </Suspense>
  )
}