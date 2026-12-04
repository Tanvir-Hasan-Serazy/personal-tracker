"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "#20241d",
          "--normal-text": "#f2f3eb",
          "--normal-border": "rgba(255,255,255,0.1)",
          "--border-radius": "14px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "!border-white/10 !bg-[#20241d] !text-[#f2f3eb] !shadow-[0_16px_40px_rgba(0,0,0,0.35)]",
          description: "!text-[#a5aa9d]",
          error: "!border-red-400/25",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
