@binding(0) @group(0) var entryPointParams_src_0 : texture_2d<f32>;

@binding(1) @group(0) var entryPointParams_dst_0 : texture_storage_2d<rgba32float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

@compute
@workgroup_size(16, 16, 1)
fn jfa_seed(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_src_0))
    {
        return;
    }
    var _S2 : vec2<f32> = vec2<f32>(gid_2);
    var _S3 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var _S4 : bool = (textureLoad((entryPointParams_src_0), ((_S3)).xy, ((_S3)).z).x) > 0.40000000596046448f;
    var _S5 : vec2<f32>;
    if(_S4)
    {
        _S5 = _S2;
    }
    else
    {
        _S5 = vec2<f32>(-1.0f, -1.0f);
    }
    var _S6 : vec2<f32>;
    if(_S4)
    {
        _S6 = vec2<f32>(-1.0f, -1.0f);
    }
    else
    {
        _S6 = _S2;
    }
    textureStore((entryPointParams_dst_0), (gid_2), (vec4<f32>(_S5, _S6)));
    return;
}

