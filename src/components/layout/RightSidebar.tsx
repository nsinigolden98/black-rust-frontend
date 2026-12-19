import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { ArrowUpRight, Flame, Sparkles, Users } from 'lucide-react';
import { useAuth } from '@/app/AuthProvider';
import { requireApi } from '@/lib/api';
import { signedMedia, signedMediaMany } from '@/lib/data';

interface Trend {
  label: string;
  count: number;
}

interface Community {
  id: string;
  name: string;
  description: string;
  joined: boolean;
}

interface Person {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  avatar_path: string | null;
  avatarDisplay?: string;
}

export function RightSidebar() {
  const { user, profile } = useAuth();
  const [avatar, setAvatar] = useState('');
  const [trends, setTrends] = useState<Trend[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    let active = true;

    if (profile?.avatar_path) {
      void signedMedia(profile.avatar_path)
        .then(url => {
          if (active) setAvatar(url);
        })
        .catch(() => {
          if (active) setAvatar('');
        });
    } else {
      setAvatar(profile?.avatar_url || '');
    }

    return () => {
      active = false;
    };
  }, [profile?.avatar_path, profile?.avatar_url]);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!user) return;
      const client = requireApi();

      try {
        const [postResult, communityResult, followResult, profileResult] = await Promise.all([
          client.from('posts')
            .select('category,content')
            .order('created_at', { ascending: false })
            .limit(100),
          client.from('communities')
            .select('id,name,description')
            .order('created_at', { ascending: false })
            .limit(5),
          client.from('follows')
            .select('following_id')
            .eq('follower_id', user.id),
          client.from('profiles')
            .select('id,username,display_name,avatar_url,avatar_path')
            .neq('id', user.id)
            .order('created_at', { ascending: false })
            .limit(12),
        ]);

        const counts = new Map<string, number>();
        (postResult.data || []).forEach(post => {
          if (post.category) {
            counts.set(post.category, (counts.get(post.category) || 0) + 1);
          }

          for (const match of (post.content || '').matchAll(/#([\p{L}\p{N}_]{2,30})/gu)) {
            const tag = `#${match[1]}`;
            counts.set(tag, (counts.get(tag) || 0) + 1);
          }
        });

        const following = new Set((followResult.data || []).map(row => row.following_id));
        const candidates = (profileResult.data || [])
          .filter(person => !following.has(person.id))
          .slice(0, 5);
        const avatarPaths = candidates
          .filter(person => person.avatar_path)
          .map(person => person.avatar_path as string);
        const avatarUrls = avatarPaths.length ? await signedMediaMany(avatarPaths) : [];
        let avatarIndex = 0;

        const suggestedPeople = candidates.map(person => ({
          ...person,
          avatarDisplay: person.avatar_path
            ? avatarUrls[avatarIndex++]
            : person.avatar_url || '',
        }));

        const communityIds = (communityResult.data || []).map(row => row.id);
        const memberResult = communityIds.length
          ? await client.from('community_members')
              .select('community_id')
              .eq('user_id', user.id)
              .in('community_id', communityIds)
          : { data: [] };
        const joinedIds = new Set((memberResult.data || []).map(row => row.community_id));

        if (active) {
          setTrends(
            [...counts.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([label, count]) => ({ label, count })),
          );
          setCommunities((communityResult.data || []).map(community => ({
            ...community,
            joined: joinedIds.has(community.id),
          })));
          setPeople(suggestedPeople);
        }
      } catch {
        if (active) {
          setTrends([]);
          setCommunities([]);
          setPeople([]);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <aside className="right-rail">
      <section className="rail-card black-rail-profile">
        <div className="black-rail-user">
          <span>
            {avatar
              ? <img src={avatar} alt="" />
              : profile?.display_name?.[0] || 'B'}
          </span>
          <div>
            <b>{profile?.display_name || 'Your profile'}</b>
            <small>@{profile?.username || 'member'}</small>
          </div>
        </div>
        <p>{profile?.bio || 'Your founder profile is your place to introduce what you are building.'}</p>
        <Link to="/profile" className="text-link">
          View your profile <ArrowUpRight size={14} />
        </Link>
      </section>

      <section className="rail-card black-rail-section">
        <header>
          <h3><Flame size={15} /> Trending now</h3>
          <Link to="/explore">View all</Link>
        </header>
        {trends.length ? trends.map((trend, index) => (
          <Link
            className="black-trend-row"
            key={trend.label}
            to={`/explore?q=${encodeURIComponent(trend.label.replace(/^#/, ''))}`}
          >
            <span>{index + 1}</span>
            <div>
              <b>{trend.label}</b>
              <small>{trend.count} recent mentions</small>
            </div>
            <Sparkles size={13} />
          </Link>
        )) : (
          <p className="muted">Trending topics will appear as the network grows.</p>
        )}
      </section>

      <section className="rail-card black-rail-section">
        <header>
          <h3><Users size={15} /> Communities</h3>
          <Link to="/communities">View all</Link>
        </header>
        {communities.map(community => (
          <Link className="black-community-row" key={community.id} to="/communities">
            <span>{community.name.slice(0, 1)}</span>
            <div>
              <b>{community.name}</b>
              <small>{community.description || 'A BLACK community'}</small>
            </div>
            <em>{community.joined ? 'Joined' : 'Explore'}</em>
          </Link>
        ))}
      </section>

      <section className="rail-card black-rail-section">
        <header>
          <h3><Sparkles size={15} /> Suggested for you</h3>
          <Link to="/explore">View all</Link>
        </header>
        {people.map(person => (
          <Link className="black-suggested-row" key={person.id} to={`/profile/${person.username}`}>
            <span>
              {person.avatarDisplay
                ? <img src={person.avatarDisplay} alt="" loading="lazy" />
                : person.display_name?.[0] || 'B'}
            </span>
            <div>
              <b>{person.display_name}</b>
              <small>@{person.username}</small>
            </div>
            <ArrowUpRight size={13} />
          </Link>
        ))}
      </section>

      <p className="footer-note">
        BLACK · Innovation Platform<br />
        {!Capacitor.isNativePlatform() && <><Link to="/download">Download app</Link> · </>}
        <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
      </p>
    </aside>
  );
}
