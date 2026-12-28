// Binary edge-aware mask. Little-endian int32 unary terms and forward pair terms.
#include <vector>
#include <algorithm>
#include <cstdio>
using namespace std;
struct Edge { int to,cap,next; };
struct Cut {
 vector<int> first,at,level,q;
 vector<Edge> e;
 int s,t;
 Cut(int n):first(n+2,-1),at(n+2),level(n+2),q(n+2),s(n),t(n+1){e.reserve(6*n+4);}
 void add(int x,int y,int c,int r=0){
  e.push_back({y,c,first[x]});first[x]=int(e.size())-1;
  e.push_back({x,r,first[y]});first[y]=int(e.size())-1;
 }
 bool bfs(){
  fill(level.begin(),level.end(),-1);q[0]=s;level[s]=0;
  int tail=1;
  for(int j=0;j<tail;j++){
   int u=q[j];
   if(level[t]>=0&&level[u]>=level[t])break;
   for(int a=first[u];a>=0;a=e[a].next)if(e[a].cap>0&&level[e[a].to]<0){
    int v=e[a].to;level[v]=level[u]+1;q[tail++]=v;
   }
  }
  return level[t]>=0;
 }
 int dfs(int x,int f){
  if(x==t)return f;
  for(int &a=at[x];a>=0;a=e[a].next){
   Edge &v=e[a];
   if(v.cap&&level[v.to]==level[x]+1){
    int sent=dfs(v.to,min(f,v.cap));
    if(sent){v.cap-=sent;e[a^1].cap+=sent;return sent;}
   }
  }
  return 0;
 }
 void solve(){while(bfs()){at=first;while(dfs(s,100000000));}}
};
int main(){
 int w,h;if(fread(&w,4,1,stdin)!=1||fread(&h,4,1,stdin)!=1||w<1||h<1||w>1800||h>2000)return 2;
 int n=w*h;Cut g(n);vector<int>a(n*3);
 if(fread(a.data(),4,a.size(),stdin)!=a.size())return 3;
 for(int i=0;i<n;++i){
  int u=a[3*i],right=a[3*i+1],down=a[3*i+2];
  if(u>0)g.add(g.s,i,u);else if(u<0)g.add(i,g.t,-u);
  if(right>0&&i%w<w-1)g.add(i,i+1,right,right);
  if(down>0&&i+w<n)g.add(i,i+w,down,down);
 }
 g.solve();
 vector<unsigned char>mask(n);
 for(int i=0;i<n;i++)mask[i]=g.level[i]>=0?255:0;
 return fwrite(mask.data(),1,n,stdout)==size_t(n)?0:4;
}
