import React from 'react'
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
  } from "@/components/ui/card"
  

interface CardProps {
  title: string
  value: string
  subtext: string
  date: string
}

const HomeCard = ({title, value, subtext, date}: CardProps) => {
  return (
    <Card className="overflow-hidden border-none bg-gradient-to-br from-white via-amber-50 to-emerald-50">
    <CardHeader className="pb-3">
      <CardTitle className="text-lg">{title}</CardTitle>
      <CardDescription className="text-3xl font-semibold text-emerald-800">{value}</CardDescription>
    </CardHeader>
    <CardContent>
      <p className="text-sm text-stone-600">{subtext}</p>
    </CardContent>
    <CardFooter>
      <p className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-stone-500">{date}</p>
    </CardFooter>
  </Card>
  
  )
}

export default HomeCard
