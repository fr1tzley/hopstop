export function dateToTimePreference(dateString: string) {
  const date = new Date(dateString)
  const dayOfWeek = date.getDay()

  return {
    periods: [
        {
            open: {
                day: dayOfWeek,
                time: "0000"
            },
            close: {
                day: dayOfWeek,
                time: "2359"
            },
        }
    ]
  }
}
