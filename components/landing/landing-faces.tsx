import { LANDING_MEMBERS, memberById } from "@/lib/landing-demo"

export function LandingFaces({
  ids,
  size = "md",
}: {
  ids: readonly string[]
  size?: "sm" | "md"
}) {
  return (
    <span className={`landing-faces landing-faces--${size}`}>
      {ids.map((id) => {
        const member = memberById(id)
        if (!member) return null
        return (
          <span
            key={id}
            className="landing-face"
            data-hue={member.hue}
            title={member.name}
          >
            {member.initials}
          </span>
        )
      })}
    </span>
  )
}

export function LandingCrew() {
  return (
    <LandingFaces ids={LANDING_MEMBERS.map((member) => member.id)} />
  )
}
